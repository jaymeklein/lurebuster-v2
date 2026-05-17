import {
  LineChart, Line, XAxis, YAxis, Tooltip,
  Legend, ResponsiveContainer, CartesianGrid
} from 'recharts'
import type { GenerationReport } from '../../../../main/services/evolution/genetic.optimizer'

interface Props { reports: GenerationReport[] }

export function GenerationChart({ reports }: Props) {
  const data = reports.map((r) => ({
    gen:   r.generation,
    best:  +(r.best.fitness  * 100).toFixed(1),
    mean:  +(r.meanFitness   * 100).toFixed(1),
    worst: +(r.worst.fitness * 100).toFixed(1),
  }))

  return (
    <div className="bg-surface-panel border border-surface-border p-3">
      <p className="text-[10px] font-semibold uppercase tracking-widest text-ink-muted mb-2">
        Bypass Rate per Generation (%)
      </p>
      <ResponsiveContainer width="100%" height={180}>
        <LineChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: -10 }}>
          <CartesianGrid strokeDasharray="2 4" stroke="rgba(26,28,46,0.9)" />
          <XAxis
            dataKey="gen"
            stroke="transparent"
            tick={{ fill: '#4a4d65', fontSize: 10, fontFamily: 'Share Tech Mono' }}
            tickLine={false}
            label={{ value: 'Generation', position: 'insideBottom', offset: -2, fill: '#4a4d65', fontSize: 10 }}
          />
          <YAxis
            domain={[0, 100]}
            stroke="transparent"
            tick={{ fill: '#4a4d65', fontSize: 10, fontFamily: 'Share Tech Mono' }}
            tickLine={false}
            unit="%"
            width={32}
          />
          <Tooltip
            contentStyle={{
              background: '#10121f',
              border: '1px solid #2a2d45',
              fontSize: 11,
              fontFamily: 'Share Tech Mono',
              color: '#e8e6d8',
            }}
            formatter={(v: number) => [`${v}%`]}
          />
          <Legend
            iconSize={8}
            iconType="circle"
            wrapperStyle={{ fontSize: 10, fontFamily: 'Share Tech Mono' }}
          />
          <Line type="monotone" dataKey="best"  name="Best"  stroke="#22c55e" dot={false} strokeWidth={2} isAnimationActive={false} />
          <Line type="monotone" dataKey="mean"  name="Mean"  stroke="#d97706" dot={false} strokeWidth={1.5} isAnimationActive={false} />
          <Line type="monotone" dataKey="worst" name="Worst" stroke="#dc2626" dot={false} strokeWidth={1} strokeDasharray="4 2" isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
