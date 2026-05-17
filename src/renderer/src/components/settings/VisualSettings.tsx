import { useSettingsStore, type AppTheme } from '@/stores/settings.store'
import { Switch } from '@/components/ui/switch'
import { Label }  from '@/components/ui/label'
import { cn }     from '@/lib/utils'

const THEMES: Array<{ id: AppTheme; label: string; accent: string; bg: string }> = [
  { id: 'phosphor', label: 'Phosphor', accent: '#f59e0b', bg: '#1a120040' },
  { id: 'matrix',   label: 'Matrix',   accent: '#22c55e', bg: '#04160440' },
  { id: 'arctic',   label: 'Arctic',   accent: '#38bdf8', bg: '#04101a40' },
  { id: 'sakura',   label: 'Sakura',   accent: '#f472b6', bg: '#1a041140' },
  { id: 'ghost',    label: 'Ghost',    accent: '#d4d4d8', bg: '#10101040' },
]

const ZOOM_OPTIONS = [
  { value: 1.25, label: 'LG' },
  { value: 1.5,  label: 'XL' },
  { value: 1.75, label: '2X' },
  { value: 2.0,  label: '3X' },
]

export function VisualSettings() {
  const {
    theme, uiZoom, scanlines, dotGrid,
    setTheme, setUiZoom, setScanlines, setDotGrid,
  } = useSettingsStore()

  return (
    <div className="space-y-6">

      {/* Theme */}
      <div>
        <div className="text-[10px] font-semibold uppercase tracking-widest text-ink-muted mb-3">
          Accent Theme
        </div>
        <div className="flex gap-2 flex-wrap">
          {THEMES.map((t) => (
            <button
              key={t.id}
              onClick={() => setTheme(t.id)}
              title={t.label}
              className={cn(
                'flex flex-col items-center gap-1.5 p-2 border transition-all',
                theme === t.id
                  ? 'border-[var(--accent)] bg-[var(--accent-dim)]'
                  : 'border-surface-border bg-surface-card hover:border-surface-border-bright'
              )}
            >
              {/* Swatch */}
              <div
                className="w-10 h-6 rounded-sm"
                style={{ background: `linear-gradient(135deg, ${t.bg} 50%, ${t.accent}55)`, border: `1px solid ${t.accent}60` }}
              >
                <div className="w-full h-full flex items-end justify-end p-0.5">
                  <div className="w-2 h-2 rounded-sm" style={{ background: t.accent }} />
                </div>
              </div>
              <span
                className="text-[9px] font-semibold uppercase tracking-widest"
                style={{ color: theme === t.id ? t.accent : undefined }}
              >
                {t.label}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* UI Scale */}
      <div>
        <div className="text-[10px] font-semibold uppercase tracking-widest text-ink-muted mb-3">
          UI Scale
        </div>
        <div className="flex gap-1">
          {ZOOM_OPTIONS.map((z) => (
            <button
              key={z.value}
              onClick={() => setUiZoom(z.value)}
              className={cn(
                'px-4 py-1.5 text-xs font-semibold uppercase tracking-widest border transition-all',
                uiZoom === z.value
                  ? 'border-[var(--accent)] bg-[var(--accent-dim)] text-[var(--accent-bright)]'
                  : 'border-surface-border text-ink-muted hover:border-surface-border-bright hover:text-ink-secondary'
              )}
            >
              {z.label}
            </button>
          ))}
        </div>
        <p className="text-[10px] font-mono text-ink-dim mt-1.5">
          Current: {Math.round(uiZoom * 100)}%
        </p>
      </div>

      {/* Atmosphere */}
      <div>
        <div className="text-[10px] font-semibold uppercase tracking-widest text-ink-muted mb-3">
          Atmosphere
        </div>
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label className="text-xs text-ink-secondary">Dot grid background</Label>
            <Switch checked={dotGrid} onCheckedChange={setDotGrid} />
          </div>
          <div className="flex items-center justify-between">
            <Label className="text-xs text-ink-secondary">CRT scanlines overlay</Label>
            <Switch checked={scanlines} onCheckedChange={setScanlines} />
          </div>
        </div>
      </div>

    </div>
  )
}
