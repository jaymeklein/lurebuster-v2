import { useState, useEffect, useCallback, useMemo } from 'react'
import { useSettingsStore } from '@/stores/settings.store'
import { RefreshCw, ChevronDown, ChevronRight, Copy, Check } from 'lucide-react'
import type { PlaceholderGroup } from '../../../../main/services/faker/provider.service'

const MODULE_LABELS: Record<string, string> = {
  person:    'Person',
  internet:  'Internet',
  phone:     'Phone',
  location:  'Location',
  finance:   'Finance',
  date:      'Date',
  lorem:     'Lorem',
  helpers:   'Helpers',
  string:    'String',
  number:    'Number',
  datatype:  'Datatype',
  special:   'Special / Custom',
}

export function PlaceholderBrowser() {
  const { locale } = useSettingsStore()
  const [groups, setGroups] = useState<PlaceholderGroup[]>([])
  const [loading, setLoading] = useState(false)
  const [filter, setFilter] = useState('')
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})
  const [copied, setCopied] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await window.api.faker.list(locale)
      setGroups(data)
    } finally {
      setLoading(false)
    }
  }, [locale])

  useEffect(() => { load() }, [load])

  function toggleGroup(module: string) {
    setCollapsed(c => ({ ...c, [module]: !c[module] }))
  }

  function copyKey(key: string) {
    navigator.clipboard.writeText(key).catch(() => {})
    setCopied(key)
    setTimeout(() => setCopied(null), 1200)
  }

  const q = filter.toLowerCase()

  const filtered = useMemo(() =>
    groups.map(g => ({
      ...g,
      entries: q
        ? g.entries.filter(e =>
            e.key.toLowerCase().includes(q) || e.preview.toLowerCase().includes(q)
          )
        : g.entries,
    })).filter(g => g.entries.length > 0),
  [groups, q])

  const total = useMemo(() => groups.reduce((s, g) => s + g.entries.length, 0), [groups])

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Header */}
      <div className="shrink-0 flex items-center justify-between mb-4">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-widest text-ink-muted">
            Placeholder Library
          </div>
          {!loading && (
            <div className="text-[10px] font-mono text-ink-dim mt-0.5">
              <span className="text-[var(--accent-bright)] font-semibold">{total}</span>
              {' '}generators · {locale.replace('_', '-')}
            </div>
          )}
        </div>
        <button
          onClick={load}
          disabled={loading}
          className="flex items-center gap-1.5 px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider border border-surface-border text-ink-muted hover:text-ink-secondary hover:border-surface-border-bright transition-colors disabled:opacity-40"
        >
          <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Filter */}
      <div className="shrink-0 mb-3">
        <input
          type="text"
          value={filter}
          onChange={e => setFilter(e.target.value)}
          placeholder="Filter placeholders…"
          className="w-full bg-surface-panel border border-surface-border px-3 py-1.5 text-[11px] font-mono text-ink-primary placeholder:text-ink-dim focus:outline-none focus:border-[var(--accent)]/60"
        />
      </div>

      {/* Groups */}
      <div className="flex-1 overflow-y-auto space-y-1 min-h-0 pr-1">
        {loading && (
          <div className="flex items-center justify-center h-24">
            <span className="text-[10px] font-mono text-ink-muted animate-pulse">Loading…</span>
          </div>
        )}

        {!loading && filtered.length === 0 && (
          <div className="flex items-center justify-center h-24">
            <span className="text-[10px] font-mono text-ink-dim">No results for "{filter}"</span>
          </div>
        )}

        {!loading && filtered.map(group => {
          const isCollapsed = collapsed[group.module]
          const label = MODULE_LABELS[group.module] ?? group.module.toUpperCase()
          return (
            <div key={group.module} className="border border-surface-border">
              {/* Group header */}
              <button
                onClick={() => toggleGroup(group.module)}
                className="w-full flex items-center gap-2 px-3 py-2 bg-surface-panel hover:bg-surface-card transition-colors text-left"
              >
                {isCollapsed
                  ? <ChevronRight className="h-3 w-3 text-ink-muted shrink-0" />
                  : <ChevronDown  className="h-3 w-3 text-ink-muted shrink-0" />}
                <span className="text-[10px] font-semibold uppercase tracking-widest text-ink-secondary flex-1">
                  {label}
                </span>
                <span className="text-[10px] font-mono text-ink-dim">
                  {group.entries.length}
                </span>
              </button>

              {/* Entries */}
              {!isCollapsed && (
                <div className="divide-y divide-surface-border/40">
                  {group.entries.map(entry => {
                    const isCopied = copied === entry.key
                    return (
                      <div
                        key={entry.key}
                        onClick={() => copyKey(entry.key)}
                        className={`group flex items-center gap-3 px-3 py-2 cursor-pointer transition-colors
                          ${isCopied
                            ? 'bg-success/10'
                            : 'bg-surface-base hover:bg-surface-panel'}`}
                      >
                        {/* Placeholder key */}
                        <span className={`text-[10px] font-mono w-64 shrink-0 truncate transition-colors
                          ${isCopied ? 'text-success-bright' : 'text-[var(--accent-bright)]'}`}>
                          {entry.key}
                        </span>

                        {/* Preview */}
                        <span className="flex-1 text-[10px] font-mono text-ink-muted truncate min-w-0">
                          {entry.preview}
                        </span>

                        {/* Copy icon */}
                        <span className="shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                          {isCopied
                            ? <Check className="h-3 w-3 text-success-bright" />
                            : <Copy  className="h-3 w-3 text-ink-dim" />}
                        </span>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </div>

      <p className="shrink-0 mt-3 text-[9px] font-mono text-ink-dim leading-relaxed">
        Click any row to copy the placeholder. Paste it into the request body — it is replaced with a fresh value on every request.
        Special / Custom entries are templates; edit the part after the colon before pasting.
      </p>
    </div>
  )
}
