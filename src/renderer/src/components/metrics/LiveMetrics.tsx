import { useAttackStore } from '@/stores/attack.store'
import { RequestRateChart } from './RequestRateChart'
import { StatusPieChart }   from './StatusPieChart'
import { formatBytes, formatMs } from '@/lib/utils'

interface StatCardProps {
  label: string
  value: string
  sub?: string
  variant?: 'default' | 'amber' | 'success' | 'danger' | 'warn'
}

function StatCard({ label, value, sub, variant = 'default' }: StatCardProps) {
  const valueColor = {
    default: 'text-ink-primary',
    amber:   'text-[var(--accent-bright)]',
    success: 'text-success-bright',
    danger:  'text-danger-bright',
    warn:    'text-warn-bright',
  }[variant]

  return (
    <div className="bg-surface-panel border border-surface-border p-3 flex flex-col gap-1 hover:border-surface-border-bright transition-colors">
      <span className="text-[10px] font-semibold uppercase tracking-widest text-ink-muted">{label}</span>
      <span className={`font-mono text-2xl font-bold leading-none ${valueColor}`}>{value}</span>
      {sub && <span className="text-[10px] font-mono text-ink-dim">{sub}</span>}
    </div>
  )
}

export function LiveMetrics() {
  const { metrics, metricsHistory } = useAttackStore()

  if (!metrics) {
    return (
      <div className="h-full flex flex-col items-center justify-center gap-3 text-ink-dim">
        <div className="w-12 h-12 border border-surface-border flex items-center justify-center">
          <div className="w-4 h-4 border border-ink-dim opacity-30" />
        </div>
        <p className="text-xs font-mono">Start an attack to see live metrics</p>
      </div>
    )
  }

  const successRate = metrics.totalRequests > 0
    ? (metrics.successCount / metrics.totalRequests * 100).toFixed(1)
    : '0.0'

  return (
    <div className="space-y-4">
      {/* Top row — primary stats */}
      <div className="grid grid-cols-4 gap-3">
        <StatCard label="Req/s"    value={metrics.rps.toFixed(1)}           variant="amber"   sub="rolling 5s" />
        <StatCard label="Total"    value={String(metrics.totalRequests)}     variant="default" />
        <StatCard label="Success %" value={`${successRate}%`}               variant="success" sub={`${metrics.successCount} ok`} />
        <StatCard label="Avg RTT"  value={formatMs(metrics.meanResponseMs)}  variant="default" />
      </div>

      {/* Middle row — error breakdown */}
      <div className="grid grid-cols-4 gap-3">
        <StatCard label="2xx OK"      value={String(metrics.successCount)}      variant="success" />
        <StatCard label="4xx Client"  value={String(metrics.clientErrorCount)}   variant="warn" />
        <StatCard label="5xx Server"  value={String(metrics.serverErrorCount)}   variant="danger" />
        <StatCard label="Net Errors"  value={String(metrics.networkErrorCount)}  variant="default" />
      </div>

      {/* Data transfer */}
      <div className="grid grid-cols-2 gap-3">
        <StatCard label="Data Sent"     value={formatBytes(metrics.bytesSent)}     variant="amber" />
        <StatCard label="Data Received" value={formatBytes(metrics.bytesReceived)} variant="default" />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-surface-panel border border-surface-border p-3">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-ink-muted mb-2">
            Requests / sec
          </p>
          <RequestRateChart history={metricsHistory} />
        </div>
        <div className="bg-surface-panel border border-surface-border p-3">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-ink-muted mb-2">
            Status Distribution
          </p>
          <StatusPieChart snapshot={metrics} />
        </div>
      </div>

      {/* Status code breakdown */}
      {Object.keys(metrics.statusCodes).length > 0 && (
        <div className="bg-surface-panel border border-surface-border p-3">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-ink-muted mb-2">
            Status Codes
          </p>
          <div className="flex flex-wrap gap-2">
            {Object.entries(metrics.statusCodes)
              .sort(([a], [b]) => Number(a) - Number(b))
              .map(([code, count]) => {
                const c = Number(code)
                const cls = c >= 500 ? 'badge-5xx' : c >= 400 ? 'badge-4xx' : 'badge-2xx'
                return (
                  <span key={code} className={`${cls} border px-2 py-0.5 font-mono text-[10px]`}>
                    {code}: {count}
                  </span>
                )
              })
            }
          </div>
        </div>
      )}
    </div>
  )
}
