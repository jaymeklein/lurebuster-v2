import { useEffect } from 'react'
import { useAttackStore } from '../stores/attack.store'
import { useSettingsStore } from '../stores/settings.store'
import type { MetricsSnapshot, LogEntry } from '@shared/types/metrics.types'

export function useAttack() {
  const store = useAttackStore()
  const { proxyUrl, evolutionEnabled, headerRandomization } = useSettingsStore()

  useEffect(() => {
    const unMetrics   = window.api.on.metrics((s) => store.pushMetrics(s as MetricsSnapshot))
    const unLog       = window.api.on.log((e) => store.pushLog(e as LogEntry))
    const unProxyDead = window.api.on.proxyDead(() => {
      store.setStatus({ running: false, stoppedAt: Date.now(), proxyDead: true })
    })
    return () => { unMetrics(); unLog(); unProxyDead() }
  }, [])

  async function start() {
    store.reset()
    store.setStatus({ running: false })
    const config = {
      ...store.config,
      proxyUrl: proxyUrl || undefined,
      evolutionEnabled,
      fieldMappings: evolutionEnabled ? store.fieldMappings : [],
      headerRandomization: headerRandomization.enabled ? headerRandomization : undefined,
    }
    await window.api.attack.start(config)
    store.setStatus({ running: true, startedAt: Date.now() })
  }

  async function stop() {
    await window.api.attack.stop()
    store.setStatus({ ...store.status, running: false, stoppedAt: Date.now() })
  }

  return { start, stop, ...store }
}
