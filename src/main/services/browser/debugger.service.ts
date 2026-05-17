import { webContents, session } from 'electron'
import type { BrowserWindow } from 'electron'
import { ProviderService } from '../faker/provider.service'
import { IPC } from '@shared/ipc-channels'
import type { FillRecord, FieldFillRequest, CapturedSubmission } from '@shared/types/browser.types'

const ASSET_RE = /\.(png|jpg|jpeg|gif|webp|svg|ico|woff2?|ttf|eot|css|js|map)(\?.*)?$/i
const ASSET_TYPES = new Set(['Image', 'Stylesheet', 'Script', 'Font', 'Media', 'Manifest'])

interface CDPRequest {
  url: string
  method: string
  headers: Record<string, string>
  postData?: string
}

export class DebuggerService {
  private provider = new ProviderService()
  private attachedId: number | null = null
  private fillRecords: FillRecord[] = []
  private processedIds = new Set<string>()

  constructor(private mainWindow: BrowserWindow) {}

  attach(webContentsId: number, fillRecords: FillRecord[]): void {
    if (this.attachedId !== null && this.attachedId !== webContentsId) {
      this.detach(this.attachedId)
    }

    const wc = webContents.fromId(webContentsId)
    if (!wc) {
      console.warn('[DebuggerService] webContents not found:', webContentsId)
      return
    }

    this.fillRecords = fillRecords
    this.processedIds = new Set()

    if (wc.debugger.isAttached()) return

    try {
      wc.debugger.attach('1.3')
    } catch (e) {
      console.error('[DebuggerService] attach failed:', e)
      return
    }

    wc.debugger.sendCommand('Network.enable', { maxPostDataSize: 65536 })
      .catch(e => console.error('[DebuggerService] Network.enable failed:', e))

    wc.debugger.on('message', (_, method, params) => {
      this.onCDPMessage(method, params as Record<string, unknown>)
    })

    this.attachedId = webContentsId
  }

  detach(webContentsId: number): void {
    const wc = webContents.fromId(webContentsId)
    if (wc) {
      try {
        if (wc.debugger.isAttached()) wc.debugger.detach()
      } catch {
        // target may already be gone
      }
    }
    if (this.attachedId === webContentsId) {
      this.attachedId = null
      this.fillRecords = []
      this.processedIds = new Set()
    }
  }

  async getCookies(url: string): Promise<string> {
    try {
      const cookies = await session.defaultSession.cookies.get({ url })
      return cookies.map(c => `${c.name}=${c.value}`).join('; ')
    } catch {
      return ''
    }
  }

  generateFillValues(requests: FieldFillRequest[]): FillRecord[] {
    return requests.map(r => ({
      fieldName: r.fieldName,
      placeholder: r.placeholder,
      fakerType: r.placeholder.replace(/^\{\{|\}\}$/g, ''),
      filledValue: this.provider.replacePlaceholders(r.placeholder),
    }))
  }

  private onCDPMessage(method: string, params: Record<string, unknown>): void {
    if (method !== 'Network.requestWillBeSent') return
    if (this.fillRecords.length === 0) return

    const requestId = params.requestId as string | undefined
    if (requestId && this.processedIds.has(requestId)) return

    const req = params.request as CDPRequest
    const type = params.type as string | undefined

    if (req.method === 'GET') return
    if (type && ASSET_TYPES.has(type)) return

    try {
      if (ASSET_RE.test(new URL(req.url).pathname)) return
    } catch {
      return
    }

    if (!req.postData) return
    if (!this.matchesSubmission(req.postData)) return

    if (requestId) this.processedIds.add(requestId)
    this.flush(req).catch(e => console.error('[DebuggerService] flush error:', e))
  }

  private async flush(req: CDPRequest): Promise<void> {
    const cookies = await this.getCookies(req.url)
    const contentType = req.headers['Content-Type'] ?? req.headers['content-type'] ?? ''
    const body = this.substituteValues(req.postData ?? '', contentType)

    const submission: CapturedSubmission = {
      url:         req.url,
      method:      req.method,
      headers:     req.headers,
      cookies,
      body,
      contentType,
    }

    this.mainWindow.webContents.send(IPC.BROWSER_SUBMISSION, submission)
    // Tracking continues until user explicitly calls detach()
  }

  private matchesSubmission(body: string): boolean {
    if (this.fillRecords.length === 0) return false

    let decoded = body
    try { decoded = decodeURIComponent(body) } catch { /* use raw */ }

    const threshold = Math.ceil(this.fillRecords.length * 0.5)
    let hits = 0
    for (const fill of this.fillRecords) {
      if (decoded.includes(fill.filledValue) || body.includes(fill.filledValue)) hits++
    }
    return hits >= threshold
  }

  private substituteValues(body: string, contentType: string): string {
    if (contentType.includes('application/json')) {
      try {
        const parsed: unknown = JSON.parse(body)
        this.substituteInObject(parsed)
        return JSON.stringify(parsed, null, 2)
      } catch { /* fall through */ }
    }

    let result = body
    for (const fill of this.fillRecords) {
      const enc = encodeURIComponent(fill.filledValue)
      result = result.split(enc).join(fill.placeholder)
      result = result.split(fill.filledValue).join(fill.placeholder)
    }
    return result
  }

  private substituteInObject(obj: unknown): void {
    if (typeof obj !== 'object' || obj === null) return
    const rec = obj as Record<string, unknown>
    for (const key of Object.keys(rec)) {
      const val = rec[key]
      if (typeof val === 'string') {
        const match = this.fillRecords.find(f => f.filledValue === val)
        if (match) {
          rec[key] = match.placeholder
        } else {
          // Recurse into serialized JSON strings (e.g. "field": "{\"nested\":\"value\"}")
          const trimmed = val.trim()
          if ((trimmed.startsWith('{') || trimmed.startsWith('[')) && trimmed.length > 2) {
            try {
              const nested: unknown = JSON.parse(val)
              if (typeof nested === 'object' && nested !== null) {
                this.substituteInObject(nested)
                rec[key] = JSON.stringify(nested)
              }
            } catch { /* not valid JSON, leave as-is */ }
          }
        }
      } else {
        this.substituteInObject(val)
      }
    }
  }
}
