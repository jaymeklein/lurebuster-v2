import { useEffect, useState } from 'react'
import { useSettingsStore } from '@/stores/settings.store'
import { Label }  from '@/components/ui/label'
import { Input }  from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Badge }  from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Loader2, CheckCircle2, XCircle } from 'lucide-react'
import type { AIProviderType } from '@shared/types/ai.types'

const PROVIDERS: Array<{ value: AIProviderType; label: string; description: string }> = [
  {
    value: 'local',
    label: 'Offline — Transformer.js',
    description: 'No internet required. ~23MB model bundled. Uses all-MiniLM-L6-v2. Best for air-gapped use.',
  },
  {
    value: 'ollama',
    label: 'Ollama (local LLM)',
    description: 'Requires Ollama running on your machine. Higher quality than embedding-only approach.',
  },
  {
    value: 'claude',
    label: 'Claude API',
    description: 'Best mapping quality. Requires an Anthropic API key. Sends form field data to Anthropic.',
  },
]

export function AISettings() {
  const { aiProvider, setAIProvider, evolutionEnabled, setEvolutionEnabled } = useSettingsStore()
  const [status, setStatus] = useState<{ ready: boolean; error?: string } | null>(null)
  const [checking, setChecking] = useState(false)

  async function checkStatus() {
    setChecking(true)
    try {
      await window.api.ai.setProvider(aiProvider)
      const s = await window.api.ai.status()
      setStatus({ ready: s.ready })
    } catch (e) {
      setStatus({ ready: false, error: String(e) })
    } finally {
      setChecking(false)
    }
  }

  return (
    <div className="space-y-6 max-w-lg">
      {/* Provider selector */}
      <div>
        <div className="text-[10px] font-semibold uppercase tracking-widest text-ink-muted mb-3">
          AI Provider — Field Mapping
        </div>
        <div className="space-y-2">
          {PROVIDERS.map((p) => (
            <label
              key={p.value}
              className={`flex items-start gap-3 border p-3 cursor-pointer transition-colors
                ${aiProvider.type === p.value
                  ? 'border-[var(--accent)] bg-[var(--accent-dim)]'
                  : 'border-surface-border bg-surface-panel hover:border-surface-border-bright'
                }`}
            >
              <input
                type="radio"
                value={p.value}
                checked={aiProvider.type === p.value}
                onChange={() => {
                  setAIProvider({ ...aiProvider, type: p.value })
                  setStatus(null)
                }}
                className="mt-0.5 accent-[var(--accent)]"
              />
              <div>
                <p className="text-xs font-semibold text-ink-primary">{p.label}</p>
                <p className="text-[10px] font-mono text-ink-muted mt-0.5">{p.description}</p>
              </div>
            </label>
          ))}
        </div>
      </div>

      {/* Ollama config */}
      {aiProvider.type === 'ollama' && (
        <div className="space-y-3">
          <div>
            <Label className="mb-1.5 block">Ollama URL</Label>
            <Input
              value={aiProvider.ollamaUrl ?? 'http://localhost:11434'}
              onChange={(e) => setAIProvider({ ...aiProvider, ollamaUrl: e.target.value })}
            />
          </div>
          <div>
            <Label className="mb-1.5 block">Model name</Label>
            <Input
              value={aiProvider.ollamaModel ?? 'llama3'}
              onChange={(e) => setAIProvider({ ...aiProvider, ollamaModel: e.target.value })}
            />
          </div>
        </div>
      )}

      {/* Claude config */}
      {aiProvider.type === 'claude' && (
        <div>
          <Label className="mb-1.5 block">Anthropic API Key</Label>
          <Input
            type="password"
            value={aiProvider.claudeApiKey ?? ''}
            onChange={(e) => setAIProvider({ ...aiProvider, claudeApiKey: e.target.value })}
            placeholder="sk-ant-..."
          />
        </div>
      )}

      {/* Status check */}
      <div className="flex items-center gap-3">
        <Button variant="amber" size="sm" onClick={checkStatus} disabled={checking}>
          {checking ? <Loader2 className="animate-spin h-3.5 w-3.5 mr-1.5" /> : null}
          Test Connection
        </Button>
        {status && (
          status.ready
            ? <Badge variant="success" className="flex items-center gap-1"><CheckCircle2 className="h-3 w-3" /> Ready</Badge>
            : <Badge variant="destructive" className="flex items-center gap-1"><XCircle className="h-3 w-3" /> {status.error ?? 'Not ready'}</Badge>
        )}
      </div>

      {/* Evolution toggle */}
      <div className="border border-surface-border bg-surface-panel p-4 space-y-2">
        <div className="flex items-center gap-3">
          <Switch checked={evolutionEnabled} onCheckedChange={setEvolutionEnabled} />
          <div>
            <p className="text-xs font-semibold text-ink-primary">Genetic Evolution</p>
            <p className="text-[10px] font-mono text-ink-muted mt-0.5">
              Automatically evolves payload variations to maximize 2xx bypass rate.
              Uses Module 05 — Genetic Algorithms.
            </p>
          </div>
        </div>
        {evolutionEnabled && (
          <div className="border border-[var(--accent)]/20 bg-[var(--accent-dim)] px-3 py-2 text-[10px] font-mono text-[var(--accent)]">
            ▲ Evolution active — results visible in the Evolution tab
          </div>
        )}
      </div>
    </div>
  )
}
