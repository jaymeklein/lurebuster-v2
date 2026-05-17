import { useState } from 'react'
import { useSettingsStore } from '@/stores/settings.store'
import { Label }  from '@/components/ui/label'
import { Input }  from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge }  from '@/components/ui/badge'
import { Shield, Loader2, CheckCircle, XCircle, Save } from 'lucide-react'

type TestState = 'idle' | 'testing' | 'ok' | 'fail'

interface TestResult {
  ip?: string
  latencyMs?: number
  error?: string
}

export function ProxySettings() {
  const { proxyUrl, setProxyUrl } = useSettingsStore()
  const [testState,  setTestState]  = useState<TestState>('idle')
  const [testResult, setTestResult] = useState<TestResult | null>(null)

  async function runTest() {
    setTestState('testing')
    setTestResult(null)
    const r = await window.api.proxy.test(proxyUrl)
    setTestResult(r)
    setTestState(r.success ? 'ok' : 'fail')
  }

  function handleChange(v: string) {
    setProxyUrl(v)
    setTestState('idle')
    setTestResult(null)
  }

  return (
    <div className="space-y-4 max-w-lg">
      <div className="flex items-center gap-2">
        <Shield className="h-3.5 w-3.5 text-[var(--accent)]" />
        <span className="text-[10px] font-semibold uppercase tracking-widest text-ink-muted">
          Proxy Configuration
        </span>
      </div>

      <div>
        <Label className="mb-1.5 block">Proxy URL (leave empty to disable)</Label>
        <div className="flex gap-2">
          <Input
            value={proxyUrl}
            onChange={(e) => handleChange(e.target.value)}
            placeholder="http://127.0.0.1:8080  or  socks5://user:pass@host:1080"
            className="flex-1"
          />
          <Button
            variant="ghost"
            size="sm"
            className="h-9 px-3 shrink-0"
            disabled={testState === 'testing'}
            onClick={runTest}
          >
            {testState === 'testing'
              ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
              : 'Test'}
          </Button>
        </div>

        <div className="flex items-center gap-2 mt-1.5">
          <Save className="h-2.5 w-2.5 text-ink-dim" />
          <p className="text-[10px] font-mono text-ink-dim">
            Saved automatically · HTTP, HTTPS, and SOCKS5 supported
          </p>
        </div>
      </div>

      {/* Test result */}
      {testState === 'ok' && testResult && (
        <div className="flex items-center gap-2 border border-success/30 bg-success/5 px-3 py-2">
          <CheckCircle className="h-3.5 w-3.5 text-success-bright shrink-0" />
          <div className="flex flex-col gap-0.5">
            <span className="text-xs font-mono text-success-bright">Proxy reachable</span>
            {testResult.ip && (
              <span className="text-[10px] font-mono text-ink-muted">
                Exit IP: <span className="text-ink-secondary">{testResult.ip}</span>
                {testResult.latencyMs !== undefined && (
                  <span className="ml-2 text-ink-dim">{testResult.latencyMs} ms</span>
                )}
              </span>
            )}
          </div>
        </div>
      )}

      {testState === 'fail' && testResult && (
        <div className="flex items-start gap-2 border border-danger/30 bg-danger/5 px-3 py-2">
          <XCircle className="h-3.5 w-3.5 text-danger-bright shrink-0 mt-0.5" />
          <div className="flex flex-col gap-0.5">
            <span className="text-xs font-mono text-danger-bright">Connection failed</span>
            {testResult.error && (
              <span className="text-[10px] font-mono text-ink-muted break-all">{testResult.error}</span>
            )}
          </div>
        </div>
      )}

      {/* Active proxy badge */}
      {proxyUrl && testState === 'idle' && (
        <div className="flex items-center gap-2">
          <Badge variant="success">Proxy configured</Badge>
          <span className="font-mono text-[10px] text-ink-muted truncate max-w-xs">{proxyUrl}</span>
        </div>
      )}
    </div>
  )
}
