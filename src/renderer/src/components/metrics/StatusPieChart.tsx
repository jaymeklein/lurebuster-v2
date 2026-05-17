import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts'
import type { MetricsSnapshot } from '@shared/types/metrics.types'

const SEGMENTS = [
  { key: 'successCount',      name: '2xx OK',   color: '#16a34a' },
  { key: 'clientErrorCount',  name: '4xx Err',  color: '#ca8a04' },
  { key: 'serverErrorCount',  name: '5xx Err',  color: '#dc2626' },
  { key: 'networkErrorCount', name: 'Net ERR',  color: '#4a4d65' },
] as const

interface Props { snapshot: MetricsSnapshot }

export function StatusPieChart({ snapshot }: Props) {
  const data = SEGMENTS
    .map(({ key, name, color }) => ({ name, value: snapshot[key], color }))
    .filter((d) => d.value > 0)

  if (data.length === 0) {
    return (
      <div className="h-36 flex items-center justify-center text-[11px] font-mono text-ink-dim">
        no data
      </div>
    )
  }

  return (
    <ResponsiveContainer width="100%" height={140}>
      <PieChart>
        <Pie
          data={data}
          dataKey="value"
          cx="50%"
          cy="50%"
          outerRadius={50}
          innerRadius={28}
          paddingAngle={2}
          isAnimationActive={false}
        >
          {data.map((entry) => (
            <Cell key={entry.name} fill={entry.color} stroke="transparent" />
          ))}
        </Pie>
        <Tooltip
          contentStyle={{
            background: '#10121f',
            border: '1px solid #2a2d45',
            fontSize: 11,
            fontFamily: 'Share Tech Mono',
            color: '#e8e6d8',
          }}
        />
        <Legend
          iconSize={8}
          iconType="square"
          wrapperStyle={{ fontSize: 10, fontFamily: 'Share Tech Mono', color: '#4a4d65' }}
        />
      </PieChart>
    </ResponsiveContainer>
  )
}
