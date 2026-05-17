import type { LogEntry, MetricsSnapshot } from '@shared/types/metrics.types'

const ROLLING_WINDOW_MS = 5000

export class MetricsAggregator {
  private entries: LogEntry[] = []

  ingest(entry: LogEntry) {
    this.entries.push(entry)
    const cutoff = Date.now() - ROLLING_WINDOW_MS * 2
    this.entries = this.entries.filter((e) => e.timestamp > cutoff)
  }

  snapshot(): MetricsSnapshot {
    const now = Date.now()
    const windowStart = now - ROLLING_WINDOW_MS
    const recent = this.entries.filter((e) => e.timestamp >= windowStart)
    const all = this.entries

    const success = all.filter((e) => typeof e.status === 'number' && e.status >= 200 && e.status < 300).length
    const client  = all.filter((e) => typeof e.status === 'number' && e.status >= 400 && e.status < 500).length
    const server  = all.filter((e) => typeof e.status === 'number' && e.status >= 500).length
    const errors  = all.filter((e) => e.status === 'ERR').length

    const statusCodes: Record<number, number> = {}
    for (const e of all) {
      if (typeof e.status === 'number') {
        statusCodes[e.status] = (statusCodes[e.status] ?? 0) + 1
      }
    }

    return {
      timestamp: now,
      totalRequests: all.length,
      successCount: success,
      clientErrorCount: client,
      serverErrorCount: server,
      networkErrorCount: errors,
      bytesSent: all.reduce((s, e) => s + e.bytesSent, 0),
      bytesReceived: all.reduce((s, e) => s + e.bytesReceived, 0),
      rps: recent.length / (ROLLING_WINDOW_MS / 1000),
      meanResponseMs: all.length > 0
        ? all.reduce((s, e) => s + e.responseMs, 0) / all.length
        : 0,
      statusCodes,
    }
  }

  reset() {
    this.entries = []
  }
}
