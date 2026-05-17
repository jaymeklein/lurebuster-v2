import { useEffect, useRef, useState } from 'react'
import { Button }   from '@/components/ui/button'
import { Input }    from '@/components/ui/input'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { Trash2, ArrowDownToLine, Copy, Download, X } from 'lucide-react'
import { useAttackStore } from '@/stores/attack.store'
import type { LogEntry } from '@shared/types/metrics.types'

function statusBadgeClass(status: number | 'ERR'): string {
  if (status === 'ERR') return 'badge-err'
  if (status >= 500)    return 'badge-5xx'
  if (status >= 400)    return 'badge-4xx'
  return 'badge-2xx'
}

function statusTextColor(status: number | 'ERR'): string {
  if (status === 'ERR') return 'text-ink-muted'
  if (status >= 500)    return 'text-danger-bright'
  if (status >= 400)    return 'text-warn-bright'
  if (status >= 200 && status < 300) return 'text-success-bright'
  return 'text-ink-secondary'
}

function Row({ entry, onClick }: { entry: LogEntry; onClick: () => void }) {
  const ts = new Date(entry.timestamp).toLocaleTimeString('en', {
    hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit',
  })
  const hasDetail = !!(entry.requestBody || entry.responseBody || entry.errorMessage)
  return (
    <button
      className={[
        'w-full text-left flex items-center gap-2 px-3 py-[3px] text-[11px] font-mono',
        'border-b border-surface-border/30 transition-colors',
        hasDetail
          ? 'hover:bg-surface-card/60 cursor-pointer'
          : 'hover:bg-surface-card/40 cursor-default',
      ].join(' ')}
      onClick={hasDetail ? onClick : undefined}
      title={hasDetail ? 'Click to inspect request/response' : undefined}
    >
      <span className="text-ink-dim w-16 shrink-0 tabular-nums">{ts}</span>
      <span className={`${statusBadgeClass(entry.status)} border px-1 py-px w-12 text-center text-[10px] shrink-0`}>
        {entry.status}
      </span>
      <span className={`${statusTextColor(entry.status)} w-14 text-right tabular-nums shrink-0`}>
        {entry.responseMs}ms
      </span>
      <span className="text-ink-muted w-7 text-center shrink-0 tabular-nums">T{entry.thread}</span>
      <span className="text-ink-dim tabular-nums">
        ↑{(entry.bytesSent / 1024).toFixed(1)}K ↓{(entry.bytesReceived / 1024).toFixed(1)}K
      </span>
      {hasDetail && (
        <span className="ml-auto text-[9px] text-ink-dim/60 shrink-0">inspect →</span>
      )}
    </button>
  )
}

function matchesQuery(entry: LogEntry, q: string): boolean {
  if (!q) return true
  const lower = q.toLowerCase()
  if (String(entry.status).toLowerCase().includes(lower)) return true
  if (`t${entry.thread}`.includes(lower)) return true
  if (lower === 'err' && entry.status === 'ERR') return true
  if (lower === '2xx' && typeof entry.status === 'number' && entry.status >= 200 && entry.status < 300) return true
  if (lower === '4xx' && typeof entry.status === 'number' && entry.status >= 400 && entry.status < 500) return true
  if (lower === '5xx' && typeof entry.status === 'number' && entry.status >= 500) return true
  return false
}

// ---------------------------------------------------------------------------
// Log detail dialog
// ---------------------------------------------------------------------------

function downloadFile(content: string, filename: string) {
  const blob = new Blob([content], { type: 'text/plain' })
  const url  = URL.createObjectURL(blob)
  const a    = document.createElement('a')
  a.href = url; a.download = filename
  document.body.appendChild(a); a.click()
  document.body.removeChild(a); URL.revokeObjectURL(url)
}

function buildCurl(
  method: string,
  url: string,
  headers: Record<string, string>,
  body?: string,
): string {
  const lines: string[] = [`curl -X ${method} '${url.replace(/'/g, "'\\''")}'`]
  for (const [k, v] of Object.entries(headers)) {
    lines.push(`  -H '${k}: ${v.replace(/'/g, "'\\''")}'`)
  }
  if (body && method !== 'GET') {
    lines.push(`  -d '${body.replace(/'/g, "'\\''")}'`)
  }
  return lines.join(' \\\n')
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <Button
      variant="ghost" size="sm"
      className="h-6 px-2 text-[10px] font-mono"
      onClick={() => {
        navigator.clipboard.writeText(text).then(() => {
          setCopied(true)
          setTimeout(() => setCopied(false), 1500)
        })
      }}
    >
      <Copy className="h-3 w-3 mr-1" />
      {copied ? 'Copied!' : label}
    </Button>
  )
}

function LogDetailDialog({ entry, onClose }: { entry: LogEntry | null; onClose: () => void }) {
  const { config } = useAttackStore()

  if (!entry) return null

  const ts = new Date(entry.timestamp).toLocaleTimeString('en', {
    hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit',
  })
  const curlText = buildCurl(config.method, config.url, config.headers, entry.requestBody)
  const slug = entry.timestamp.toString()

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="max-w-3xl max-h-[85vh] flex flex-col gap-0 p-0 bg-surface-base border-surface-border">
        <DialogHeader className="flex-row items-center justify-between px-4 py-3 border-b border-surface-border shrink-0">
          <DialogTitle className="text-[11px] font-mono font-semibold uppercase tracking-widest text-ink-muted">
            Request / Response — {ts} — {entry.status} — {entry.responseMs}ms
          </DialogTitle>
          <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0" onClick={onClose}>
            <X className="h-3 w-3" />
          </Button>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto min-h-0 divide-y divide-surface-border/50">

          {/* ── Request ── */}
          <section className="p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-semibold uppercase tracking-widest text-ink-muted">Request</span>
              <div className="flex items-center gap-1">
                <CopyButton text={curlText} label="Copy as cURL" />
                <Button
                  variant="ghost" size="sm"
                  className="h-6 px-2 text-[10px] font-mono"
                  onClick={() => downloadFile(curlText, `request-${slug}.sh`)}
                >
                  <Download className="h-3 w-3 mr-1" />
                  Save
                </Button>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-[11px] font-mono">
                <span className="text-[var(--accent)] font-bold">{config.method}</span>
                <span className="text-ink-primary break-all">{config.url}</span>
              </div>

              {Object.keys(config.headers).length > 0 && (
                <div className="bg-surface-panel border border-surface-border/60 rounded p-2 text-[10px] font-mono space-y-0.5">
                  {Object.entries(config.headers).map(([k, v]) => (
                    <div key={k}>
                      <span className="text-ink-secondary">{k}:</span>
                      <span className="text-ink-primary ml-1">{v}</span>
                    </div>
                  ))}
                </div>
              )}

              {entry.requestBody ? (
                <pre className="bg-surface-panel border border-surface-border/60 rounded p-2 text-[10px] font-mono text-ink-primary overflow-x-auto whitespace-pre-wrap break-all max-h-48">
                  {entry.requestBody}
                </pre>
              ) : (
                <p className="text-[10px] font-mono text-ink-dim italic">— no body —</p>
              )}
            </div>
          </section>

          {/* ── Response ── */}
          <section className="p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-semibold uppercase tracking-widest text-ink-muted">Response</span>
              <div className="flex items-center gap-1">
                {entry.responseBody && (
                  <>
                    <CopyButton text={entry.responseBody} label="Copy" />
                    <Button
                      variant="ghost" size="sm"
                      className="h-6 px-2 text-[10px] font-mono"
                      onClick={() => downloadFile(entry.responseBody!, `response-${slug}.txt`)}
                    >
                      <Download className="h-3 w-3 mr-1" />
                      Save
                    </Button>
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3 text-[11px] font-mono mb-2">
              <span className={statusTextColor(entry.status)}>{entry.status}</span>
              <span className="text-ink-dim">{entry.responseMs}ms</span>
              <span className="text-ink-dim">↑{(entry.bytesSent / 1024).toFixed(1)}K ↓{(entry.bytesReceived / 1024).toFixed(1)}K</span>
            </div>

            {entry.errorMessage ? (
              <p className="text-[10px] font-mono text-danger-bright bg-surface-panel border border-surface-border/60 rounded p-2">
                {entry.errorMessage}
              </p>
            ) : entry.responseBody ? (
              <pre className="bg-surface-panel border border-surface-border/60 rounded p-2 text-[10px] font-mono text-ink-primary overflow-x-auto whitespace-pre-wrap break-all max-h-64">
                {entry.responseBody}
              </pre>
            ) : (
              <p className="text-[10px] font-mono text-ink-dim italic">— no response body captured —</p>
            )}
          </section>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

interface ActivityLogProps {
  hideHeader?: boolean
}

export function ActivityLog({ hideHeader = false }: ActivityLogProps) {
  const { log, clearLog, status } = useAttackStore()
  const [query, setQuery]               = useState('')
  const [autoScroll, setAutoScroll]     = useState(true)
  const [selectedEntry, setSelectedEntry] = useState<LogEntry | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  const filtered = log.filter((e) => matchesQuery(e, query)).slice().reverse()

  useEffect(() => {
    if (autoScroll && bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'auto' })
    }
  }, [log.length, autoScroll])

  function handleScroll() {
    const el = scrollRef.current
    if (!el) return
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 40
    setAutoScroll(atBottom)
  }

  function jumpToBottom() {
    setAutoScroll(true)
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header — omitted when AppShell renders its own */}
      {!hideHeader && (
        <div className="flex items-center gap-2 px-3 py-1.5 border-b border-surface-border shrink-0">
          <span className="text-[10px] font-semibold uppercase tracking-widest text-ink-muted shrink-0">
            Activity Log
          </span>
          {status.running && <span className="terminal-cursor text-[10px] font-mono text-success-bright" />}
          <span className="text-[10px] font-mono text-ink-dim shrink-0 tabular-nums w-10">
            {filtered.length}/{log.length}
          </span>
          <div className="flex-1 min-w-0">
            <Input
              placeholder="Filter: status, 2xx, 4xx, 5xx, ERR, T0…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="h-6 text-[10px] font-mono py-0"
            />
          </div>
          {!autoScroll && (
            <Button variant="ghost" size="icon-sm" onClick={jumpToBottom} title="Jump to bottom">
              <ArrowDownToLine className="h-3 w-3 text-[var(--accent)]" />
            </Button>
          )}
          <Button variant="ghost" size="icon-sm" onClick={clearLog} disabled={log.length === 0} title="Clear log">
            <Trash2 className="h-3 w-3" />
          </Button>
        </div>
      )}

      {/* Toolbar when header is external */}
      {hideHeader && (
        <div className="flex items-center gap-2 px-3 py-1 shrink-0 border-b border-surface-border/40">
          <span className="text-[10px] font-mono text-ink-dim tabular-nums shrink-0">
            {filtered.length}/{log.length}
          </span>
          <div className="flex-1 min-w-0">
            <Input
              placeholder="Filter: 200, 4xx, ERR, T0…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="h-5 text-[10px] font-mono py-0"
            />
          </div>
          {!autoScroll && (
            <Button variant="ghost" size="icon-sm" onClick={jumpToBottom} title="Jump to bottom">
              <ArrowDownToLine className="h-3 w-3 text-[var(--accent)]" />
            </Button>
          )}
          <Button variant="ghost" size="icon-sm" onClick={clearLog} disabled={log.length === 0} title="Clear">
            <Trash2 className="h-3 w-3" />
          </Button>
        </div>
      )}

      {/* Scrollable rows */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto min-h-0"
      >
        {filtered.length === 0 ? (
          <div className="flex items-center justify-center h-full min-h-[3rem] text-[11px] font-mono text-ink-dim">
            {log.length === 0 ? '— no entries —' : '— no matches —'}
          </div>
        ) : (
          filtered.map((entry, i) => (
            <Row
              key={`${entry.timestamp}-${i}`}
              entry={entry}
              onClick={() => setSelectedEntry(entry)}
            />
          ))
        )}
        <div ref={bottomRef} />
      </div>

      <LogDetailDialog
        entry={selectedEntry}
        onClose={() => setSelectedEntry(null)}
      />
    </div>
  )
}
