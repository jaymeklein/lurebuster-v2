import { useState } from 'react'
import {
  Dialog, DialogContent, DialogHeader, DialogFooter, DialogTitle, DialogClose,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Loader2, Terminal, CheckCircle, AlertCircle } from 'lucide-react'
import { useAttackStore } from '@/stores/attack.store'
import {
  parseCurl, extractBodyFields, buildBodyWithPlaceholders, toFormFields,
} from '@/lib/curl-parser'

type ImportState = 'idle' | 'parsing' | 'mapping' | 'done' | 'error'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function CurlImportDialog({ open, onOpenChange }: Props) {
  const { setConfig } = useAttackStore()
  const [curlInput, setCurlInput] = useState('')
  const [state, setState]         = useState<ImportState>('idle')
  const [statusMsg, setStatusMsg] = useState('')

  async function handleImport() {
    if (!curlInput.trim()) return

    setState('parsing')
    setStatusMsg('Parsing cURL command…')

    let parsed
    try {
      parsed = parseCurl(curlInput)
      if (!parsed.url) throw new Error('No URL found in cURL command.')
    } catch (e) {
      setState('error')
      setStatusMsg(e instanceof Error ? e.message : 'Failed to parse cURL.')
      return
    }

    const bodyFields = extractBodyFields(parsed.body, parsed.contentType)
    let bodyWithPlaceholders = parsed.body
    let finalMsg = ''

    if (bodyFields.length > 0) {
      setState('mapping')
      setStatusMsg(`Mapping ${bodyFields.length} field${bodyFields.length !== 1 ? 's' : ''} with AI…`)

      try {
        const mappings = await window.api.ai.mapFields(toFormFields(bodyFields))
        bodyWithPlaceholders = buildBodyWithPlaceholders(parsed.body, parsed.contentType, mappings)
        finalMsg = `${bodyFields.length} field${bodyFields.length !== 1 ? 's' : ''} mapped with AI.`
      } catch {
        finalMsg = 'AI mapping unavailable — body imported as-is.'
      }
    } else {
      finalMsg = parsed.body ? 'Imported — no mappable body fields found.' : 'Imported (no body).'
    }

    setConfig({
      url:     parsed.url,
      method:  parsed.method as never,
      headers: parsed.headers,
      body:    bodyWithPlaceholders,
    })

    setState('done')
    setStatusMsg(finalMsg)
    setTimeout(() => handleClose(), 1400)
  }

  function handleClose() {
    if (state === 'parsing' || state === 'mapping') return
    setState('idle')
    setStatusMsg('')
    setCurlInput('')
    onOpenChange(false)
  }

  const busy = state === 'parsing' || state === 'mapping'

  return (
    <Dialog open={open} onOpenChange={() => handleClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Terminal className="h-3.5 w-3.5 text-[var(--accent)]" />
            Import from cURL
          </DialogTitle>
          <p className="text-[10px] font-mono text-ink-muted mt-1">
            Paste a cURL command — URL, method, headers, cookies, and body fields are extracted.
            Body fields are AI-mapped to Faker placeholders automatically.
          </p>
        </DialogHeader>

        <div className="px-4 py-3 space-y-3">
          <textarea
            className="w-full h-44 bg-surface-base border border-surface-border px-3 py-2 font-mono text-[11px] text-ink-primary placeholder:text-ink-muted resize-none focus:outline-none focus:border-[var(--accent)] hover:border-surface-border-bright transition-colors"
            placeholder={"curl 'https://example.com/login' \\\n  -H 'Content-Type: application/json' \\\n  -H 'Cookie: session=abc123' \\\n  --data-raw '{\"email\":\"user@example.com\",\"password\":\"secret\"}'"}
            value={curlInput}
            onChange={(e) => {
              setCurlInput(e.target.value)
              if (state !== 'idle') { setState('idle'); setStatusMsg('') }
            }}
            disabled={busy}
            spellCheck={false}
          />

          {statusMsg && (
            <div className={`flex items-center gap-2 text-[10px] font-mono ${
              state === 'error' ? 'text-danger-bright'
              : state === 'done' ? 'text-success-bright'
              : 'text-ink-secondary'
            }`}>
              {busy                && <Loader2      className="h-3 w-3 animate-spin shrink-0" />}
              {state === 'done'    && <CheckCircle  className="h-3 w-3 shrink-0" />}
              {state === 'error'   && <AlertCircle  className="h-3 w-3 shrink-0" />}
              {statusMsg}
            </div>
          )}
        </div>

        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost" size="sm" disabled={busy} onClick={handleClose}>
              Cancel
            </Button>
          </DialogClose>
          <Button
            variant="amber"
            size="sm"
            disabled={!curlInput.trim() || busy}
            onClick={handleImport}
          >
            {busy
              ? <><Loader2 className="h-3 w-3 mr-1.5 animate-spin" />Processing…</>
              : 'Import →'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
