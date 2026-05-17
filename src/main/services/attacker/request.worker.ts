import { workerData, parentPort } from 'worker_threads'
import { fetch, ProxyAgent } from 'undici'
import { ProviderService } from '../faker/provider.service'
import { randomProfile } from './browser-profiles'
import type { AttackConfig } from '@shared/types/attack.types'
import type { LogEntry } from '@shared/types/metrics.types'

const config: AttackConfig & { threadId: number; locale: string } = workerData
const provider = new ProviderService(config.locale)
let running = true

parentPort!.on('message', (msg: string | { type: 'stop' } | { type: 'setBody'; body: string } | { type: 'proxyDead' }) => {
  if (msg === 'stop' || (typeof msg === 'object' && msg.type === 'stop')) {
    running = false
  } else if (typeof msg === 'object' && msg.type === 'setBody') {
    config.body = msg.body
  }
})

const PROXY_DEAD_THRESHOLD = 5
const MAX_BODY_LOG = 4 * 1024

async function run() {
  let count = 0
  const limit = config.requestCount
  let consecutiveErrors = 0

  const rawProxy = config.proxyUrl
  const dispatcher = rawProxy
    ? new ProxyAgent(rawProxy.includes('://') ? rawProxy : `http://${rawProxy}`)
    : undefined

  while (running && (limit === 0 || count < limit)) {
    const start = Date.now()
    let status: number | 'ERR' = 'ERR'
    let bytesSent = 0
    let bytesReceived = 0
    let requestBody: string | undefined
    let responseBody: string | undefined
    let errorMessage: string | undefined

    try {
      const body = provider.replacePlaceholders(config.body, true)
      bytesSent = Buffer.byteLength(body)
      requestBody = body.length <= MAX_BODY_LOG ? body : body.slice(0, MAX_BODY_LOG) + '\n[truncated]'

      let effectiveHeaders: Record<string, string> = { ...config.headers }
      const hr = config.headerRandomization
      if (hr?.enabled && hr.selected.length > 0) {
        const profile = randomProfile()
        const extra: Record<string, string> = {}
        for (const h of hr.selected) {
          const val = profile[h as keyof typeof profile]
          if (val) extra[h] = val
        }
        effectiveHeaders = { ...extra, ...config.headers }
      }

      const res = await fetch(config.url, {
        method: config.method,
        headers: effectiveHeaders,
        body: config.method !== 'GET' ? body : undefined,
        dispatcher,
      } as never)

      status = res.status
      const resText = await res.text()
      bytesReceived = Buffer.byteLength(resText)
      responseBody = resText.length <= MAX_BODY_LOG ? resText : resText.slice(0, MAX_BODY_LOG) + '\n[truncated]'
      consecutiveErrors = 0
    } catch (e) {
      status = 'ERR'
      errorMessage = e instanceof Error ? e.message : String(e)
      if (dispatcher) {
        consecutiveErrors++
        if (consecutiveErrors >= PROXY_DEAD_THRESHOLD) {
          parentPort!.postMessage({ type: 'proxyDead' })
          running = false
        }
      }
    }

    const entry: LogEntry = {
      timestamp: Date.now(),
      status,
      responseMs: Date.now() - start,
      bytesSent,
      bytesReceived,
      thread: config.threadId,
      requestBody,
      responseBody,
      errorMessage,
    }

    parentPort!.postMessage(entry)
    count++

    if (config.delayMs > 0) await sleep(config.delayMs)
  }

  parentPort!.postMessage({ done: true, threadId: config.threadId })
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

run()
