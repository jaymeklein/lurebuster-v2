import { useSettingsStore } from '@/stores/settings.store'
import { Switch } from '@/components/ui/switch'
import { Separator } from '@/components/ui/separator'

interface HeaderOption {
  label: string
  keys: string[]
  description: string
  example: string
}

const HEADER_OPTIONS: HeaderOption[] = [
  {
    label: 'User-Agent',
    keys: ['User-Agent'],
    description: 'Browser name, version, and OS',
    example: 'Mozilla/5.0 (Windows NT 10.0…) Chrome/124',
  },
  {
    label: 'sec-ch-ua  +  Mobile  +  Platform',
    keys: ['sec-ch-ua', 'sec-ch-ua-mobile', 'sec-ch-ua-platform'],
    description: 'Client hints: browser brand and device type',
    example: '"Chromium";v="124", "Google Chrome";v="124"',
  },
  {
    label: 'Accept-Language',
    keys: ['Accept-Language'],
    description: 'Preferred response language(s)',
    example: 'pt-BR,pt;q=0.9,en-US;q=0.8',
  },
  {
    label: 'Accept-Encoding',
    keys: ['Accept-Encoding'],
    description: 'Supported compression algorithms',
    example: 'gzip, deflate, br, zstd',
  },
  {
    label: 'DNT',
    keys: ['DNT'],
    description: 'Do Not Track signal (0 or 1)',
    example: '1',
  },
]

export function HeaderSettings() {
  const { headerRandomization, setHeaderRandomization } = useSettingsStore()

  function toggleEnabled(v: boolean) {
    setHeaderRandomization({ ...headerRandomization, enabled: v })
  }

  function isGroupSelected(keys: string[]): boolean {
    return keys.every((k) => headerRandomization.selected.includes(k))
  }

  function toggleGroup(keys: string[], on: boolean) {
    let next = headerRandomization.selected.filter((h) => !keys.includes(h))
    if (on) next = [...next, ...keys]
    setHeaderRandomization({ ...headerRandomization, selected: next })
  }

  return (
    <div className="space-y-5">
      {/* Master toggle */}
      <div>
        <div className="text-[10px] font-semibold uppercase tracking-widest text-ink-muted mb-3">
          Browser Header Randomization
        </div>
        <div className="border border-surface-border bg-surface-panel p-4">
          <div className="flex items-center gap-3">
            <Switch
              checked={headerRandomization.enabled}
              onCheckedChange={toggleEnabled}
            />
            <div>
              <p className="text-xs font-semibold text-ink-primary">Randomize headers per request</p>
              <p className="text-[10px] font-mono text-ink-muted mt-0.5">
                Picks a random browser fingerprint for each request to vary the traffic signature.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Per-header toggles */}
      <div>
        <div className="text-[10px] font-semibold uppercase tracking-widest text-ink-muted mb-3">
          Headers to Randomize
        </div>
        <div className={`space-y-0 border border-surface-border divide-y divide-surface-border/50 ${!headerRandomization.enabled ? 'opacity-40 pointer-events-none' : ''}`}>
          {HEADER_OPTIONS.map((opt) => {
            const checked = isGroupSelected(opt.keys)
            return (
              <div
                key={opt.label}
                className="flex items-start gap-3 p-3 bg-surface-panel hover:bg-surface-card transition-colors cursor-pointer"
                onClick={() => toggleGroup(opt.keys, !checked)}
              >
                <div className="mt-0.5 shrink-0">
                  <div className={`w-3.5 h-3.5 border flex items-center justify-center transition-colors ${
                    checked
                      ? 'bg-[var(--accent)] border-[var(--accent)]'
                      : 'border-surface-border-bright bg-transparent'
                  }`}>
                    {checked && (
                      <svg viewBox="0 0 10 10" className="w-2 h-2 fill-surface-base">
                        <path d="M1.5 5 L4 7.5 L8.5 2.5" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                  </div>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] font-mono font-semibold text-ink-primary">{opt.label}</p>
                  <p className="text-[10px] font-mono text-ink-muted mt-0.5">{opt.description}</p>
                  <p className="text-[9px] font-mono text-ink-dim mt-0.5 truncate">{opt.example}</p>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      <Separator />

      <p className="text-[10px] font-mono text-ink-dim leading-relaxed">
        Headers you define manually in the Attack tab always take precedence over randomized values.
        Firefox profiles omit sec-ch-ua headers (accurate to real browser behavior).
      </p>
    </div>
  )
}
