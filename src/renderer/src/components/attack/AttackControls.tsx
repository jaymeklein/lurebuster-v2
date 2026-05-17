import { Button }  from '@/components/ui/button'
import { Slider }  from '@/components/ui/slider'
import { Label }   from '@/components/ui/label'
import { Input }   from '@/components/ui/input'
import { useAttackStore } from '@/stores/attack.store'
import { Zap, Clock, Hash } from 'lucide-react'

interface Props {
  running: boolean
  onStart(): void
  onStop(): void
}

export function AttackControls({ running, onStart, onStop }: Props) {
  const { config, setConfig } = useAttackStore()

  return (
    <div className="space-y-4">
      {/* Threads */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label className="flex items-center gap-1.5">
            <Zap className="h-3 w-3 text-[var(--accent)]" />
            Threads
          </Label>
          <span className="font-mono text-xs text-[var(--accent-bright)]">{config.threads ?? 5}</span>
        </div>
        <Slider
          min={1} max={50} step={1}
          value={[config.threads ?? 5]}
          onValueChange={([v]) => setConfig({ threads: v })}
        />
        <div className="flex justify-between text-[9px] font-mono text-ink-dim">
          <span>1</span><span>50</span>
        </div>
      </div>

      {/* Delay */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label className="flex items-center gap-1.5">
            <Clock className="h-3 w-3 text-[var(--accent)]" />
            Delay/thread
          </Label>
          <span className="font-mono text-xs text-[var(--accent-bright)]">{config.delayMs ?? 0}ms</span>
        </div>
        <Slider
          min={0} max={5000} step={50}
          value={[config.delayMs ?? 0]}
          onValueChange={([v]) => setConfig({ delayMs: v })}
        />
        <div className="flex justify-between text-[9px] font-mono text-ink-dim">
          <span>0ms</span><span>5000ms</span>
        </div>
      </div>

      {/* Request count */}
      <div className="space-y-1.5">
        <Label className="flex items-center gap-1.5">
          <Hash className="h-3 w-3 text-[var(--accent)]" />
          Total requests (0 = unlimited)
        </Label>
        <Input
          type="number"
          min={0}
          value={config.requestCount ?? 0}
          onChange={(e) => setConfig({ requestCount: parseInt(e.target.value) || 0 })}
        />
      </div>

      {/* Start / Stop */}
      {running ? (
        <Button variant="destructive" size="lg" className="w-full" onClick={onStop}>
          ■ Stop Attack
        </Button>
      ) : (
        <Button variant="default" size="lg" className="w-full animate-pulse-amber" onClick={onStart}>
          ▶ Launch Attack
        </Button>
      )}
    </div>
  )
}
