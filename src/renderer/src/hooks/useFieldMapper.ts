import { useState, useEffect } from 'react'
import type { FormField, FieldMapping } from '@shared/types/field.types'
import { useAttackStore } from '@/stores/attack.store'

export function useFieldMapper() {
  const [loading,  setLoading]  = useState(false)
  const [fields,   setFields]   = useState<FormField[]>([])
  const [mappings, setMappings] = useState<FieldMapping[]>([])
  const [error,    setError]    = useState<string | null>(null)
  const setFieldMappings = useAttackStore((s) => s.setFieldMappings)

  useEffect(() => { setFieldMappings(mappings) }, [mappings, setFieldMappings])

  async function analyze(url: string) {
    setLoading(true)
    setError(null)
    try {
      const f = await window.api.scraper.analyze(url)
      setFields(f)
      const m = await window.api.ai.mapFields(f)
      setMappings(m)
    } catch (e) {
      setError(String(e))
    } finally {
      setLoading(false)
    }
  }

  function overrideMapping(fieldName: string, placeholder: string) {
    setMappings((ms) =>
      ms.map((m) =>
        m.field.name === fieldName ? { ...m, placeholder, confidence: 1 } : m
      )
    )
  }

  function reset() {
    setFields([])
    setMappings([])
    setError(null)
  }

  return { analyze, loading, fields, mappings, error, overrideMapping, reset }
}
