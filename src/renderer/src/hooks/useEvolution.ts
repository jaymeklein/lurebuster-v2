import { useEffect, useState } from 'react'
import type { GenerationReport } from '../../../main/services/evolution/genetic.optimizer'

export function useEvolution() {
  const [reports, setReports] = useState<GenerationReport[]>([])
  const [latest,  setLatest]  = useState<GenerationReport | null>(null)

  useEffect(() => {
    return window.api.on.evolutionUpdate((r) => {
      const report = r as GenerationReport
      setLatest(report)
      setReports((rs) => [...rs, report].slice(-50))
    })
  }, [])

  function reset() {
    setReports([])
    setLatest(null)
  }

  return { reports, latest, reset }
}
