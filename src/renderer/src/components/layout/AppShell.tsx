import { useRef, useEffect } from 'react'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { AttackPanel }    from '../attack/AttackPanel'
import { FieldMapper }    from '../field-mapper/FieldMapper'
import { LiveMetrics }    from '../metrics/LiveMetrics'
import { EvolutionPanel } from '../evolution/EvolutionPanel'
import { TemplateManager }from '../templates/TemplateManager'
import { Settings }       from '../settings/Settings'
import { PlaceholderBrowser } from '../faker/PlaceholderBrowser'
import { ActivityLog }    from '../attack/ActivityLog'
import { useAttackStore } from '@/stores/attack.store'
import { useSettingsStore } from '@/stores/settings.store'
import {
  Crosshair, Cpu, BarChart2, Dna, Library, SlidersHorizontal, BookOpen,
  Minus, Square, X, ChevronDown, ChevronUp,
} from 'lucide-react'
import { useState } from 'react'

const TABS = [
  { id: 'attack',    label: 'Attack',    icon: Crosshair },
  { id: 'fields',    label: 'Fields',    icon: Cpu },
  { id: 'metrics',   label: 'Metrics',   icon: BarChart2 },
  { id: 'evolution', label: 'Evolution', icon: Dna },
  { id: 'templates',    label: 'Templates',    icon: Library },
  { id: 'placeholders', label: 'Placeholders', icon: BookOpen },
  { id: 'settings',     label: 'Settings',     icon: SlidersHorizontal },
] as const

export function AppShell() {
  const { status } = useAttackStore()
  const {
    logVisible, logHeight, dotGrid, scanlines,
    setLogVisible, setLogHeight,
  } = useSettingsStore()
  const [tab, setTab] = useState<string>('attack')

  useEffect(() => {
    const handler = (e: Event) => setTab((e as CustomEvent<string>).detail)
    window.addEventListener('lb:set-tab', handler)
    return () => window.removeEventListener('lb:set-tab', handler)
  }, [])
  const dragRef = useRef<{ startY: number; startH: number } | null>(null)

  function startResize(e: React.MouseEvent) {
    e.preventDefault()
    dragRef.current = { startY: e.clientY, startH: logHeight }
    const onMove = (ev: MouseEvent) => {
      if (!dragRef.current) return
      const delta = dragRef.current.startY - ev.clientY
      setLogHeight(Math.max(80, Math.min(520, dragRef.current.startH + delta)))
    }
    const onUp = () => {
      dragRef.current = null
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
  }

  return (
    <div className={`flex flex-col h-screen bg-surface-base overflow-hidden ${dotGrid ? 'dot-grid-bg' : ''} ${scanlines ? 'scanlines' : ''}`}>

      {/* ── Title bar ── */}
      <div
        className="flex items-center justify-between h-9 px-4 bg-surface-base border-b border-surface-border select-none shrink-0"
        style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
      >
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 border border-[var(--accent)] flex items-center justify-center opacity-80">
            <div className="w-2 h-2 bg-[var(--accent)]" />
          </div>
          <span className="font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--accent-bright)]">
            LureBuster
          </span>
          <span className="text-[9px] text-ink-muted font-mono tracking-widest ml-1">v2.0</span>
          {status.running && (
            <div className="flex items-center gap-1.5 ml-3">
              <div className="pulse-dot" />
              <span className="text-[10px] font-mono text-success-bright uppercase tracking-wider">active</span>
            </div>
          )}
        </div>

        <div
          className="flex items-center gap-1"
          style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
        >
          <button onClick={() => window.api.window.minimize()}
            className="h-6 w-6 flex items-center justify-center text-ink-muted hover:text-ink-primary hover:bg-surface-card transition-colors">
            <Minus className="h-3 w-3" />
          </button>
          <button onClick={() => window.api.window.maximize()}
            className="h-6 w-6 flex items-center justify-center text-ink-muted hover:text-ink-primary hover:bg-surface-card transition-colors">
            <Square className="h-2.5 w-2.5" />
          </button>
          <button onClick={() => window.api.window.close()}
            className="h-6 w-6 flex items-center justify-center text-ink-muted hover:text-danger-bright hover:bg-danger/10 transition-colors">
            <X className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* ── Tabs + log ── */}
      <div className="flex flex-col flex-1 overflow-hidden min-h-0">

        {/* Tab content area */}
        <Tabs value={tab} onValueChange={setTab} className="flex flex-col flex-1 overflow-hidden min-h-0">
          <TabsList className="shrink-0">
            {TABS.map(({ id, label, icon: Icon }) => (
              <TabsTrigger key={id} value={id} className="flex items-center gap-1.5">
                <Icon className="h-3 w-3" />
                <span>{label}</span>
              </TabsTrigger>
            ))}
          </TabsList>

          <div className="flex-1 overflow-hidden min-h-0">
            <TabsContent value="attack"    className="h-full p-4 m-0 overflow-hidden"><AttackPanel /></TabsContent>
            <TabsContent value="fields"    className="h-full p-0 m-0 overflow-hidden data-[state=inactive]:hidden" forceMount><FieldMapper /></TabsContent>
            <TabsContent value="metrics"   className="h-full p-4 m-0 overflow-auto"><LiveMetrics /></TabsContent>
            <TabsContent value="evolution" className="h-full p-4 m-0 overflow-hidden data-[state=inactive]:hidden" forceMount><EvolutionPanel /></TabsContent>
            <TabsContent value="templates"    className="h-full p-4 m-0 overflow-hidden"><TemplateManager /></TabsContent>
            <TabsContent value="placeholders" className="h-full p-4 m-0 overflow-hidden"><PlaceholderBrowser /></TabsContent>
            <TabsContent value="settings"     className="h-full p-4 m-0 overflow-auto"><Settings /></TabsContent>
          </div>
        </Tabs>

        {/* ── Persistent log panel ── */}
        <div className="shrink-0 border-t border-surface-border bg-surface-base relative z-10">
          {/* Resize handle */}
          {logVisible && (
            <div
              onMouseDown={startResize}
              className="h-[3px] cursor-ns-resize bg-surface-border hover:bg-[var(--accent)]/40 transition-colors"
            />
          )}

          {/* Log header */}
          <div className="flex items-center gap-2 px-3 h-7 border-b border-surface-border/60">
            <button
              onClick={() => setLogVisible(!logVisible)}
              className="flex items-center gap-1.5 text-ink-muted hover:text-ink-secondary transition-colors"
            >
              {logVisible
                ? <ChevronDown className="h-3 w-3" />
                : <ChevronUp   className="h-3 w-3" />}
              <span className="text-[10px] font-semibold uppercase tracking-widest">Console</span>
            </button>
            {status.running && <span className="terminal-cursor text-[10px]" />}
          </div>

          {/* Log body */}
          {logVisible && (
            <div style={{ height: logHeight }}>
              <ActivityLog hideHeader />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
