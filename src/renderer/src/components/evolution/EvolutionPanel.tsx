import { useEvolution }    from '@/hooks/useEvolution'
import { GenerationChart } from './GenerationChart'
import { PopulationTable } from './PopulationTable'
import { Badge }           from '@/components/ui/badge'
import { Dna }             from 'lucide-react'

export function EvolutionPanel() {
  const { latest, reports } = useEvolution()

  return (
    <div className="flex flex-col h-full gap-4">
      {/* Header */}
      <div className="flex items-center gap-3 flex-wrap shrink-0">
        <div className="flex items-center gap-2">
          <Dna className="h-4 w-4 text-[var(--accent)]" />
          <h2 className="text-sm font-semibold uppercase tracking-wider">Genetic Optimizer</h2>
        </div>

        {latest ? (
          <>
            <Badge variant="default">Gen {latest.generation}</Badge>
            <div className="flex items-center gap-1 text-xs font-mono">
              <span className="text-ink-muted">Best:</span>
              <span className="text-success-bright">{(latest.best.fitness * 100).toFixed(1)}%</span>
            </div>
            <div className="flex items-center gap-1 text-xs font-mono">
              <span className="text-ink-muted">Mean:</span>
              <span className="text-[var(--accent-bright)]">{(latest.meanFitness * 100).toFixed(1)}%</span>
            </div>
            <div className="flex items-center gap-1 text-xs font-mono">
              <span className="text-ink-muted">Worst:</span>
              <span className="text-danger-bright">{(latest.worst.fitness * 100).toFixed(1)}%</span>
            </div>
          </>
        ) : (
          <span className="text-xs font-mono text-ink-dim">
            Enable Evolution in Settings, then start an attack
          </span>
        )}
      </div>

      {/* Chart */}
      <div className="shrink-0">
        {reports.length > 0 ? (
          <GenerationChart reports={reports} />
        ) : (
          <div className="bg-surface-panel border border-surface-border h-48 flex flex-col items-center justify-center gap-3 text-ink-dim">
            <Dna className="h-8 w-8 opacity-20" />
            <p className="text-xs font-mono">Waiting for first generation…</p>
          </div>
        )}
      </div>

      {/* Population table */}
      {latest ? (
        <PopulationTable individuals={latest.population} />
      ) : (
        <div className="flex-1 bg-surface-panel border border-surface-border flex items-center justify-center">
          <p className="text-xs font-mono text-ink-dim">
            Population will appear after the first generation completes
          </p>
        </div>
      )}
    </div>
  )
}
