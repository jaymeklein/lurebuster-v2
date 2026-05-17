import { useState }       from 'react'
import { useAttack }      from '@/hooks/useAttack'
import { TargetForm }     from './TargetForm'
import { AttackControls } from './AttackControls'
import { CurlImportDialog } from './CurlImportDialog'
import { Badge }          from '@/components/ui/badge'
import { Button }         from '@/components/ui/button'
import { Terminal, WifiOff } from 'lucide-react'
import { formatMs }       from '@/lib/utils'

function MetricPill({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center gap-1.5 px-2 py-1 bg-surface-card border border-surface-border">
      <span className="text-[10px] font-mono text-ink-muted uppercase tracking-wider">{label}</span>
      <span className="text-[11px] font-mono text-[var(--accent-bright)] tabular-nums">{value}</span>
    </div>
  )
}

export function AttackPanel() {
  const { start, stop, status, metrics } = useAttack()
  const [curlOpen, setCurlOpen] = useState(false)

  const elapsed = status.running && status.startedAt
    ? formatMs(Date.now() - status.startedAt)
    : status.stoppedAt && status.startedAt
    ? formatMs(status.stoppedAt - status.startedAt)
    : null

  return (
    <>
    <div className="flex flex-col h-full gap-3">

      {/* Proxy dead banner */}
      {status.proxyDead && (
        <div className="flex items-center gap-2 px-3 py-2 border border-danger/40 bg-danger/8 shrink-0">
          <WifiOff className="h-3.5 w-3.5 text-danger-bright shrink-0" />
          <span className="text-xs font-mono text-danger-bright">
            Proxy unreachable — attack stopped. Check your proxy settings before retrying.
          </span>
        </div>
      )}

      {/* Status bar */}
      <div className="flex items-center gap-2 flex-wrap shrink-0">
        <Badge variant={status.running ? 'success' : 'outline'}>
          {status.running ? '● Running' : '○ Idle'}
        </Badge>
        {elapsed && <Badge variant="muted">{elapsed}</Badge>}
        {metrics && (
          <>
            <MetricPill label="rps"  value={metrics.rps.toFixed(1)} />
            <MetricPill label="req"  value={String(metrics.totalRequests)} />
            <MetricPill label="ok"   value={String(metrics.successCount)} />
            <MetricPill label="err"  value={String(metrics.errorCount)} />
          </>
        )}
      </div>

      {/* Config row */}
      <div className="flex-1 min-h-0 overflow-y-auto">
        <div className="flex gap-3 items-start">
          <div className="flex-1 bg-surface-panel border border-surface-border p-4">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[10px] font-semibold uppercase tracking-widest text-ink-muted">Target</span>
              <Button variant="ghost" size="sm" className="h-5 px-2 text-[9px]" onClick={() => setCurlOpen(true)}>
                <Terminal className="h-2.5 w-2.5 mr-1" />
                Import cURL
              </Button>
            </div>
            <TargetForm />
          </div>
          <div className="w-72 shrink-0 bg-surface-panel border border-surface-border p-4">
            <div className="text-[10px] font-semibold uppercase tracking-widest text-ink-muted mb-3">Parameters</div>
            <AttackControls running={status.running} onStart={start} onStop={stop} />
          </div>
        </div>
      </div>

    </div>

    <CurlImportDialog open={curlOpen} onOpenChange={setCurlOpen} />
    </>
  )
}
