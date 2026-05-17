import { useState, useEffect } from 'react'
import { Button }  from '@/components/ui/button'
import { Input }   from '@/components/ui/input'
import { Label }   from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { useTemplateStore } from '@/stores/template.store'
import { Save, X } from 'lucide-react'
import type { Template } from '@shared/types/template.types'
import type { HttpMethod } from '@shared/types/attack.types'

interface Props {
  template?: Template | null
  onClose: () => void
}

const LOCALES = ['pt_BR', 'en_US', 'es_ES', 'de_DE', 'fr_FR']

export function TemplateEditor({ template, onClose }: Props) {
  const { upsert } = useTemplateStore()

  const [name,    setName]    = useState(template?.name ?? '')
  const [desc,    setDesc]    = useState(template?.description ?? '')
  const [url,     setUrl]     = useState(template?.url ?? '')
  const [method,  setMethod]  = useState<HttpMethod>(template?.method ?? 'POST')
  const [headers, setHeaders] = useState(JSON.stringify(template?.headers ?? {}, null, 2))
  const [body,    setBody]    = useState(template?.body ?? '{}')
  const [locale,  setLocale]  = useState(template?.locale ?? 'pt_BR')
  const [error,   setError]   = useState('')

  async function save() {
    setError('')
    try {
      const headersObj = JSON.parse(headers)
      const data = { name, description: desc, url, method, headers: headersObj, body, locale }
      if (template) {
        const updated = await window.api.templates.save(data)
        upsert(updated)
      } else {
        const created = await window.api.templates.save(data)
        upsert(created)
      }
      onClose()
    } catch (e) {
      setError(String(e))
    }
  }

  return (
    <div className="flex flex-col h-full gap-3 overflow-auto">
      <div className="flex items-center justify-between shrink-0">
        <span className="text-[10px] font-semibold uppercase tracking-widest text-ink-muted">
          {template ? 'Edit Template' : 'New Template'}
        </span>
        <Button variant="ghost" size="icon-sm" onClick={onClose}>
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>

      <div className="space-y-3">
        <div>
          <Label className="mb-1.5 block">Name *</Label>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Brazilian Bank Login" />
        </div>
        <div>
          <Label className="mb-1.5 block">Description</Label>
          <Input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Optional description" />
        </div>
        <div className="flex gap-2">
          <div className="w-28 shrink-0">
            <Label className="mb-1.5 block">Method</Label>
            <Select value={method} onValueChange={(v) => setMethod(v as HttpMethod)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {['POST', 'GET', 'PUT', 'PATCH'].map((m) => (
                  <SelectItem key={m} value={m}>{m}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex-1">
            <Label className="mb-1.5 block">URL *</Label>
            <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://..." />
          </div>
        </div>
        <div>
          <Label className="mb-1.5 block">Locale</Label>
          <Select value={locale} onValueChange={setLocale}>
            <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
            <SelectContent>
              {LOCALES.map((l) => <SelectItem key={l} value={l}>{l}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label className="mb-1.5 block">Headers (JSON)</Label>
          <Textarea
            value={headers}
            onChange={(e) => setHeaders(e.target.value)}
            className="h-20"
          />
        </div>
        <div>
          <Label className="mb-1.5 block">Body (with placeholders)</Label>
          <Textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="h-32"
            placeholder={'{\n  "email": "{{INTERNET_email}}"\n}'}
          />
        </div>
      </div>

      {error && (
        <div className="border border-danger/30 bg-danger/10 px-3 py-2 text-xs font-mono text-danger-bright shrink-0">
          {error}
        </div>
      )}

      <div className="shrink-0 pt-2 border-t border-surface-border">
        <Button className="w-full" onClick={save} disabled={!name || !url}>
          <Save className="h-3.5 w-3.5 mr-2" />
          Save Template
        </Button>
      </div>
    </div>
  )
}
