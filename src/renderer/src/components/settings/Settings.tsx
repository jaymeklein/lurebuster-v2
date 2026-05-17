import { useState, useEffect, useRef } from 'react'
import { AISettings }      from './AISettings'
import { ProxySettings }   from './ProxySettings'
import { VisualSettings }  from './VisualSettings'
import { HeaderSettings }  from './HeaderSettings'
import { useSettingsStore } from '@/stores/settings.store'
import { Label }  from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Badge }   from '@/components/ui/badge'
import { Brain, Shield, Globe, Palette, Fingerprint } from 'lucide-react'

const LOCALES = [
  { value: 'pt_BR', label: 'Portuguese (Brazil)' },
  { value: 'en_US', label: 'English (US)' },
  { value: 'es',    label: 'Spanish' },
  { value: 'de',    label: 'German' },
  { value: 'fr',    label: 'French' },
  { value: 'it',    label: 'Italian' },
  { value: 'ja',    label: 'Japanese' },
  { value: 'zh_CN', label: 'Chinese (Simplified)' },
]

type Tab = 'general' | 'appearance' | 'ai' | 'proxy' | 'headers'

export function Settings() {
  const { locale, setLocale } = useSettingsStore()
  const [activeTab, setActiveTab] = useState<Tab>('general')
  const [placeholderCount, setPlaceholderCount] = useState<number | null>(null)
  const prevLocale = useRef<string | null>(null)

  useEffect(() => {
    if (prevLocale.current === locale) return
    prevLocale.current = locale
    window.api.faker.list(locale).then(groups => {
      setPlaceholderCount(groups.reduce((s, g) => s + g.entries.length, 0))
    }).catch(() => {})
  }, [locale])

  const tabs: Array<{ id: Tab; label: string; icon: React.ElementType }> = [
    { id: 'general',    label: 'General',    icon: Globe },
    { id: 'appearance', label: 'Appearance', icon: Palette },
    { id: 'ai',         label: 'AI / Evolution', icon: Brain },
    { id: 'proxy',      label: 'Proxy',      icon: Shield },
    { id: 'headers',    label: 'Headers',    icon: Fingerprint },
  ]

  return (
    <div className="flex gap-6 max-w-2xl">
      {/* Sidebar nav */}
      <div className="w-40 shrink-0 space-y-0.5">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            className={`w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold uppercase tracking-wider text-left transition-colors
              ${activeTab === id
                ? 'bg-[var(--accent-dim)] border border-[var(--border-accent)] text-[var(--accent-bright)]'
                : 'border border-transparent text-ink-muted hover:text-ink-secondary hover:bg-surface-card'
              }`}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            {label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        {activeTab === 'general' && (
          <div className="space-y-6">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-widest text-ink-muted mb-3">
                Fake Data Locale
              </div>
              <div className="space-y-2">
                <Label className="block">Default locale for Faker.js</Label>
                <div className="flex items-center gap-3">
                  <Select value={locale} onValueChange={setLocale}>
                    <SelectTrigger className="w-64">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {LOCALES.map((l) => (
                        <SelectItem key={l.value} value={l.value}>{l.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {placeholderCount !== null && (
                    <span className="text-[10px] font-mono text-ink-muted whitespace-nowrap">
                      · <span className="text-[var(--accent-bright)] font-semibold">{placeholderCount}</span> generators
                    </span>
                  )}
                </div>
                <p className="text-[10px] font-mono text-ink-dim">
                  Affects generated names, addresses, phone numbers, etc.
                </p>
              </div>
            </div>

            <Separator />

            <div>
              <div className="text-[10px] font-semibold uppercase tracking-widest text-ink-muted mb-3">
                About
              </div>
              <div className="space-y-2 font-mono text-[11px]">
                <div className="flex items-center gap-2">
                  <span className="text-ink-muted w-24">Version</span>
                  <Badge variant="default">2.0.0</Badge>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-ink-muted w-24">Runtime</span>
                  <span className="text-ink-secondary">Electron + React + TypeScript</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-ink-muted w-24">AI Model</span>
                  <span className="text-ink-secondary">all-MiniLM-L6-v2 (384-dim)</span>
                </div>
              </div>
            </div>

            <Separator />

            <div className="border border-warn/25 bg-warn/5 p-4">
              <p className="text-[10px] font-semibold uppercase tracking-widest text-warn-bright mb-1.5">
                Ethical Use
              </p>
              <p className="text-[10px] font-mono text-ink-muted leading-relaxed">
                LureBuster is intended for authorized security testing, penetration testing, and
                security research only. Use against systems you do not own or have explicit written
                permission to test is illegal and unethical.
              </p>
            </div>
          </div>
        )}

        {activeTab === 'appearance' && <VisualSettings />}
        {activeTab === 'ai' && <AISettings />}
        {activeTab === 'proxy' && <ProxySettings />}
        {activeTab === 'headers' && <HeaderSettings />}
      </div>
    </div>
  )
}
