import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useAttackStore } from '@/stores/attack.store'
import type { HttpMethod } from '@shared/types/attack.types'

const METHODS: HttpMethod[] = ['POST', 'GET', 'PUT', 'PATCH']

export function TargetForm() {
  const { config, setConfig } = useAttackStore()

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <div className="w-28 shrink-0">
          <Label className="mb-1.5 block">Method</Label>
          <Select
            value={config.method ?? 'POST'}
            onValueChange={(v) => setConfig({ method: v as HttpMethod })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {METHODS.map((m) => (
                <SelectItem key={m} value={m}>{m}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex-1">
          <Label className="mb-1.5 block">Target URL</Label>
          <Input
            placeholder="https://target.example/api/login"
            value={config.url ?? ''}
            onChange={(e) => setConfig({ url: e.target.value })}
          />
        </div>
      </div>

      <div>
        <Label className="mb-1.5 block">Headers (JSON)</Label>
        <Input
          placeholder='{"Content-Type": "application/json", "X-Custom": "value"}'
          value={JSON.stringify(config.headers ?? {})}
          onChange={(e) => {
            try {
              setConfig({ headers: JSON.parse(e.target.value) })
            } catch {
              // ignore invalid JSON while typing
            }
          }}
        />
      </div>

      <div>
        <Label className="mb-1.5 block">Request Body (with &#123;&#123;PLACEHOLDERS&#125;&#125;)</Label>
        <textarea
          className="flex w-full h-24 bg-surface-panel border border-surface-border px-3 py-2 font-mono text-xs text-ink-primary placeholder:text-ink-muted transition-colors resize-none focus:outline-none focus:border-[var(--accent)] hover:border-surface-border-bright"
          placeholder={'{\n  "email": "{{INTERNET_email}}",\n  "password": "{{INTERNET_password}}"\n}'}
          value={config.body ?? ''}
          onChange={(e) => setConfig({ body: e.target.value })}
          spellCheck={false}
        />
      </div>
    </div>
  )
}
