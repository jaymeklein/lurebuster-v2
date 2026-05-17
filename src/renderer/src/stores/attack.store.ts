import { create } from 'zustand'
import type { AttackConfig, AttackStatus } from '@shared/types/attack.types'
import type { MetricsSnapshot, LogEntry } from '@shared/types/metrics.types'
import type { FieldMapping } from '@shared/types/field.types'

const MAX_LOG = 200
const MAX_HISTORY = 120

interface AttackStore {
  config: Partial<AttackConfig>
  status: AttackStatus
  metrics: MetricsSnapshot | null
  metricsHistory: MetricsSnapshot[]
  log: LogEntry[]
  fieldMappings: FieldMapping[]

  setConfig:       (patch: Partial<AttackConfig>) => void
  setStatus:       (s: AttackStatus) => void
  pushMetrics:     (snap: MetricsSnapshot) => void
  pushLog:         (entry: LogEntry) => void
  clearLog:        () => void
  reset:           () => void
  setFieldMappings:(m: FieldMapping[]) => void
}

export const useAttackStore = create<AttackStore>((set) => ({
  config: {
    method: 'POST',
    threads: 5,
    requestCount: 0,
    delayMs: 0,
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  },
  status: { running: false },
  metrics: null,
  metricsHistory: [],
  log: [],
  fieldMappings: [],

  setConfig:       (patch)  => set((s) => ({ config: { ...s.config, ...patch } })),
  setStatus:       (status) => set({ status }),
  pushMetrics:     (snap)   => set((s) => ({
    metrics: snap,
    metricsHistory: [...s.metricsHistory, snap].slice(-MAX_HISTORY),
  })),
  pushLog:         (entry)  => set((s) => ({ log: [entry, ...s.log].slice(0, MAX_LOG) })),
  clearLog:        ()       => set({ log: [] }),
  reset:           ()       => set({ metrics: null, metricsHistory: [], log: [] }),
  setFieldMappings:(m)      => set({ fieldMappings: m }),
}))
