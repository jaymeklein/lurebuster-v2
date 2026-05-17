import {
  LineChart, Line, XAxis, YAxis, Tooltip,
  ResponsiveContainer, CartesianGrid
} from 'recharts'
import type { MetricsSnapshot } from '@shared/types/metrics.types'

interface Props { history: MetricsSnapshot[] }

export function RequestRateChart({ history }: Props) {
  const data = history.map((s, i) => ({ t: i, rps: +s.rps.toFixed(1) }))

  return (
    <ResponsiveContainer width="100%" height={140}>
      <LineChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: -10 }}>
        <CartesianGrid strokeDasharray="2 4" stroke="rgba(26,28,46,0.9)" />
        <XAxis dataKey="t" tick={false} axisLine={false} tickLine={false} />
        <YAxis
          stroke="transparent"
          tick={{ fill: '#4a4d65', fontSize: 10, fontFamily: 'Share Tech Mono' }}
          tickLine={false}
          axisLine={false}
          width={28}
        />
        <Tooltip
          contentStyle={{
            background: '#10121f',
            border: '1px solid #2a2d45',
            fontSize: 11,
            fontFamily: 'Share Tech Mono',
            color: '#e8e6d8',
          }}
          formatter={(v: number) => [`${v} req/s`, '']}
          labelFormatter={() => ''}
        />
        <Line
          type="monotone"
          dataKey="rps"
          stroke="#d97706"
          dot={false}
          strokeWidth={1.5}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  )
}
