import { ScrollArea } from '@/components/ui/scroll-area'
import type { Individual } from '../../../../main/services/evolution/genetic.optimizer'

interface Props { individuals: Individual[] }

export function PopulationTable({ individuals }: Props) {
  return (
    <div className="bg-surface-panel border border-surface-border flex flex-col flex-1 overflow-hidden">
      <div className="grid grid-cols-[3rem_5rem_5rem_4rem_1fr] gap-0 border-b border-surface-border px-3 py-1.5 shrink-0">
        {['Rank', 'ID', 'Fitness', 'Req', 'Genome (top 3 genes)'].map((h) => (
          <span key={h} className="text-[10px] font-semibold uppercase tracking-widest text-ink-muted">{h}</span>
        ))}
      </div>
      <ScrollArea className="flex-1">
        {individuals.map((ind, i) => {
          const fitnessColor =
            ind.fitness >= 0.8 ? 'text-success-bright' :
            ind.fitness >= 0.5 ? 'text-warn-bright' :
                                 'text-danger-bright'
          return (
            <div
              key={ind.id}
              className={`grid grid-cols-[3rem_5rem_5rem_4rem_1fr] gap-0 px-3 py-1.5 border-b border-surface-border/50 font-mono text-xs transition-colors
                ${i === 0 ? 'bg-success/5 border-l-2 border-l-success' : 'hover:bg-surface-card'}`}
            >
              <span className="text-ink-muted">#{i + 1}</span>
              <span className="text-ink-muted">{ind.id.slice(-6)}</span>
              <span className={fitnessColor}>{(ind.fitness * 100).toFixed(1)}%</span>
              <span className="text-ink-muted">{ind.requestCount}</span>
              <span className="text-ink-secondary truncate">
                {ind.genome.slice(0, 3).map((g) => g.placeholder.replace(/\{\{|\}\}/g, '')).join(' · ')}
              </span>
            </div>
          )
        })}
      </ScrollArea>
    </div>
  )
}
