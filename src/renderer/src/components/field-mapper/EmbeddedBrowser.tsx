import { useRef, useState, useEffect, useCallback } from 'react'
import { Button }  from '@/components/ui/button'
import { Input }   from '@/components/ui/input'
import {
  ChevronLeft, ChevronRight, RotateCcw, Loader2, ScanSearch,
  CheckCircle, AlertCircle, MousePointerClick, Crosshair, ScanLine,
  Moon, Sun, X,
} from 'lucide-react'
import { useBrowserInspector, CATALOG_GROUPS, CATALOG, type InspectorStatus } from '@/hooks/useBrowserInspector'
import type { FieldMapping } from '@shared/types/field.types'
import { cn } from '@/lib/utils'

export function EmbeddedBrowser() {
  const webviewRef  = useRef<Electron.WebviewTag>(null)
  const [address, setAddress] = useState('https://')
  const [canBack,  setCanBack]  = useState(false)
  const [canFwd,   setCanFwd]   = useState(false)
  const [loading,  setLoading]  = useState(false)
  const [failMsg,  setFailMsg]  = useState<string | null>(null)
  const [darkMode, setDarkMode] = useState(true)

  const inspector = useBrowserInspector(webviewRef)
  const {
    analyze, analyzeIncremental, pickField, pickSubmit,
    fillForm, stopTracking, reset, status, error, fieldCount, captureCount,
    mappings, removeField, updatePlaceholder, highlightField, highlightSubmit,
    submitSelector, submitLabel,
  } = inspector

  const darkModeRef = useRef(darkMode)
  darkModeRef.current = darkMode

  const injectDarkMode = useCallback(async (on: boolean) => {
    const wv = webviewRef.current
    if (!wv) return
    if (on) {
      await wv.executeJavaScript(`(function(){
        var s=document.getElementById('__lb_dark');
        if(s)return;
        var el=document.createElement('style');
        el.id='__lb_dark';
        el.textContent='html{filter:invert(100%) hue-rotate(180deg)!important}'+
          'img,video,canvas,[style*="background-image"]{filter:invert(100%) hue-rotate(180deg)!important}';
        document.head.appendChild(el);
      })()`).catch(() => {})
    } else {
      await wv.executeJavaScript(`document.getElementById('__lb_dark')?.remove()`).catch(() => {})
    }
  }, [])

  const toggleDarkMode = useCallback(async () => {
    const next = !darkModeRef.current
    setDarkMode(next)
    await injectDarkMode(next)
  }, [injectDarkMode])

  // Wire webview DOM events once on mount
  useEffect(() => {
    const wv = webviewRef.current
    if (!wv) return

    const onDidNavigate = (e: Electron.DidNavigateEvent) => {
      setAddress(e.url)
      setCanBack(wv.canGoBack())
      setCanFwd(wv.canGoForward())
      setFailMsg(null)
    }

    const onDidNavigateInPage = (e: Electron.DidNavigateInPageEvent) => {
      setAddress(e.url)
      setCanBack(wv.canGoBack())
      setCanFwd(wv.canGoForward())
    }

    const onStartLoad = () => { setLoading(true); setFailMsg(null) }

    const onStopLoad = async () => {
      setLoading(false)
      const url = wv.getURL()
      if (!url || url === 'about:blank') return
      // Re-inject dark mode after navigation (styles are wiped)
      if (darkModeRef.current) await injectDarkMode(true)
      // Auto-detect white pages
      if (!darkModeRef.current) {
        try {
          const raw = await wv.executeJavaScript(
            `(function(){var c=getComputedStyle(document.body).backgroundColor;` +
            `var m=c.match(/\\d+/g);return m?[+m[0],+m[1],+m[2]]:[0,0,0];})()`
          )
          const [r, g, b] = raw as [number, number, number]
          if (r + g + b > 600) {
            setDarkMode(true)
            await injectDarkMode(true)
          }
        } catch { /* ignore */ }
      }
    }

    const onFailLoad  = (e: Electron.DidFailLoadEvent) => {
      if (e.errorCode === -3) return
      setFailMsg(e.errorDescription || 'Page failed to load')
      setLoading(false)
    }

    wv.addEventListener('did-navigate',         onDidNavigate as EventListener)
    wv.addEventListener('did-navigate-in-page', onDidNavigateInPage as EventListener)
    wv.addEventListener('did-start-loading',    onStartLoad)
    wv.addEventListener('did-stop-loading',     onStopLoad as EventListener)
    wv.addEventListener('did-fail-load',        onFailLoad as EventListener)

    return () => {
      wv.removeEventListener('did-navigate',         onDidNavigate as EventListener)
      wv.removeEventListener('did-navigate-in-page', onDidNavigateInPage as EventListener)
      wv.removeEventListener('did-start-loading',    onStartLoad)
      wv.removeEventListener('did-stop-loading',     onStopLoad as EventListener)
      wv.removeEventListener('did-fail-load',        onFailLoad as EventListener)
    }
  }, [injectDarkMode])

  const navigate = useCallback(() => {
    const wv = webviewRef.current
    if (!wv) return
    const url = address.match(/^https?:\/\//) ? address : `https://${address}`
    wv.loadURL(url)
  }, [address])

  return (
    <div className="flex flex-col h-full min-h-0">

      {/* ── Toolbar ── */}
      <div className="flex items-center gap-1.5 px-2 py-1.5 border-b border-surface-border shrink-0 bg-surface-panel">
        <Button
          variant="ghost" size="icon"
          className="h-6 w-6" disabled={!canBack}
          onClick={() => webviewRef.current?.goBack()}
        >
          <ChevronLeft className="h-3 w-3" />
        </Button>
        <Button
          variant="ghost" size="icon"
          className="h-6 w-6" disabled={!canFwd}
          onClick={() => webviewRef.current?.goForward()}
        >
          <ChevronRight className="h-3 w-3" />
        </Button>
        <Button
          variant="ghost" size="icon"
          className="h-6 w-6"
          onClick={() => webviewRef.current?.reload()}
        >
          {loading
            ? <Loader2 className="h-3 w-3 animate-spin" />
            : <RotateCcw className="h-3 w-3" />}
        </Button>
        <Input
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && navigate()}
          className="flex-1 h-6 font-mono text-[11px]"
          placeholder="https://"
        />
        <Button variant="ghost" size="sm" className="h-6 px-2 text-[11px]" onClick={navigate}>
          Go
        </Button>
        <Button
          variant="ghost" size="icon"
          className={cn('h-6 w-6', darkMode && 'text-[var(--accent)]')}
          title={darkMode ? 'Disable dark mode' : 'Enable dark mode'}
          onClick={toggleDarkMode}
        >
          {darkMode ? <Sun className="h-3 w-3" /> : <Moon className="h-3 w-3" />}
        </Button>
      </div>

      {/* ── webview + field sidebar ── */}
      <div className="flex-1 min-h-0 flex flex-row min-w-0">
        <div className="flex-1 min-h-0 relative bg-surface-base min-w-0">
          {/* @ts-expect-error webview is an Electron-specific element */}
          <webview
            ref={webviewRef}
            src="about:blank"
            style={{ width: '100%', height: '100%', display: 'flex' }}
          />

          {failMsg && (
            <div className="absolute inset-0 flex items-center justify-center bg-surface-base/90 flex-col gap-2">
              <AlertCircle className="h-6 w-6 text-danger-bright" />
              <p className="text-xs font-mono text-danger-bright">{failMsg}</p>
              <p className="text-[10px] text-ink-dim font-mono">
                The page may block embedding (X-Frame-Options).
              </p>
            </div>
          )}
        </div>

        {mappings.length > 0 && (
          <FieldSidebar
            mappings={mappings}
            onRemove={removeField}
            onUpdate={updatePlaceholder}
            onHoverField={highlightField}
            onHoverSubmit={highlightSubmit}
            onPickField={pickField}
            submitSelector={submitSelector}
            submitLabel={submitLabel}
            onPickSubmit={pickSubmit}
          />
        )}
      </div>

      {/* ── Status footer ── */}
      <StatusFooter
        status={status}
        error={error}
        fieldCount={fieldCount}
        captureCount={captureCount}
        currentUrl={address}
        submitSelector={submitSelector}
        onAnalyze={analyze}
        onAnalyzeIncremental={analyzeIncremental}
        onPickField={pickField}
        onFill={fillForm}
        onStopTracking={stopTracking}
        onReset={reset}
      />
    </div>
  )
}

// ---------------------------------------------------------------------------

interface FooterProps {
  status:            InspectorStatus
  error:             string | null
  fieldCount:        number
  captureCount:      number
  currentUrl:        string
  submitSelector:    string | null
  onAnalyze:         (url: string) => void
  onAnalyzeIncremental: (url: string) => void
  onPickField:       () => void
  onFill:            () => void
  onStopTracking:    () => void
  onReset:           () => void
}

function StatusFooter({
  status, error, fieldCount, captureCount, currentUrl, submitSelector,
  onAnalyze, onAnalyzeIncremental, onPickField, onFill, onStopTracking, onReset,
}: FooterProps) {
  const canAnalyze = currentUrl.startsWith('http') && currentUrl !== 'about:blank'

  return (
    <div className={cn(
      'shrink-0 flex items-center gap-3 px-3 h-9 border-t border-surface-border',
      'bg-surface-panel text-[11px] font-mono',
    )}>

      {status === 'idle' && (
        <>
          <span className="text-ink-dim">Navigate to a page with a form, then click Analyze.</span>
          <Button
            variant="ghost" size="sm"
            className="h-6 ml-auto px-2 text-[10px]"
            disabled={!canAnalyze}
            onClick={() => onAnalyze(currentUrl)}
          >
            <ScanSearch className="h-3 w-3 mr-1" />
            Analyze Page
          </Button>
        </>
      )}

      {status === 'analyzing' && (
        <>
          <Loader2 className="h-3 w-3 animate-spin text-[var(--accent)] shrink-0" />
          <span className="text-ink-secondary">Detecting form fields…</span>
        </>
      )}

      {status === 'picking-field' && (
        <>
          <Crosshair className="h-3 w-3 text-warn-bright shrink-0 animate-pulse" />
          <span className="text-warn-bright">Click any input on the page to add it — Esc to cancel</span>
        </>
      )}

      {status === 'picking-submit' && (
        <>
          <Crosshair className="h-3 w-3 text-success-bright shrink-0 animate-pulse" />
          <span className="text-success-bright">Click any button to set it as Submit — Esc to cancel</span>
        </>
      )}

      {status === 'overlay-ready' && (
        <>
          <ScanSearch className="h-3 w-3 text-[var(--accent)] shrink-0" />
          <span className="text-ink-secondary">
            <span className="text-[var(--accent-bright)]">{fieldCount}</span>
            {' '}field{fieldCount !== 1 ? 's' : ''} detected
          </span>
          <Button
            variant="ghost" size="sm" className="h-6 px-2 text-[10px] ml-auto"
            disabled={!canAnalyze}
            title="Add fields found on the current page without resetting"
            onClick={() => onAnalyzeIncremental(currentUrl)}
          >
            <ScanLine className="h-3 w-3 mr-1" />
            + Scan Page
          </Button>
          <Button
            variant="ghost" size="sm" className="h-6 px-2 text-[10px]"
            title="Click an input to add it manually"
            onClick={onPickField}
          >
            <Crosshair className="h-3 w-3 mr-1" />
            Pick
          </Button>
          <Button
            variant="amber" size="sm" className="h-6 px-3 text-[10px]"
            onClick={onFill}
          >
            Fill &amp; Submit →
          </Button>
        </>
      )}

      {status === 'filling' && (
        <>
          <Loader2 className="h-3 w-3 animate-spin text-[var(--accent)] shrink-0" />
          <span className="text-ink-secondary">Generating values and filling form…</span>
        </>
      )}

      {status === 'waiting-submit' && (
        <>
          <MousePointerClick className="h-3 w-3 text-warn-bright shrink-0" />
          <span className="text-ink-secondary">
            {captureCount > 0
              ? <><span className="text-success-bright">{captureCount}</span> request{captureCount !== 1 ? 's' : ''} captured — submit more or stop</>
              : submitSelector
                ? <>Form submitted — <span className="text-ink-secondary">waiting for response…</span></>
                : <>Form filled — <span className="text-warn-bright">click Submit on the page</span></>}
          </span>
          <Button
            variant="ghost" size="sm" className="h-6 ml-auto px-2 text-[10px]"
            disabled={!canAnalyze}
            title="Add fields from current page step"
            onClick={() => onAnalyzeIncremental(currentUrl)}
          >
            <ScanLine className="h-3 w-3 mr-1" />
            + Scan
          </Button>
          <Button
            variant="ghost" size="sm" className="h-6 px-2 text-[10px]"
            onClick={onFill}
          >
            Fill Again
          </Button>
          {captureCount > 0 && (
            <Button
              variant="amber" size="sm" className="h-6 px-3 text-[10px]"
              onClick={onStopTracking}
            >
              Stop Tracking ✓
            </Button>
          )}
        </>
      )}

      {status === 'captured' && (
        <>
          <CheckCircle className="h-3 w-3 text-success-bright shrink-0" />
          <span className="text-success-bright">
            {captureCount} request{captureCount !== 1 ? 's' : ''} captured — switch to Attack tab.
          </span>
          <Button
            variant="ghost" size="sm" className="h-6 ml-auto px-2 text-[10px] text-ink-dim"
            onClick={onReset}
          >
            Reset
          </Button>
        </>
      )}

      {status === 'error' && (
        <>
          <AlertCircle className="h-3 w-3 text-danger-bright shrink-0" />
          <span className="text-danger-bright truncate max-w-[60%]">{error ?? 'An error occurred.'}</span>
          <Button
            variant="ghost" size="sm" className="h-6 ml-auto px-2 text-[10px] text-ink-dim"
            onClick={onReset}
          >
            Reset
          </Button>
        </>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Field sidebar
// ---------------------------------------------------------------------------

function FieldRowItem({ mapping, onUpdate, onRemove, onHoverField }: {
  mapping: FieldMapping
  onUpdate: (name: string, placeholder: string) => void
  onRemove: (name: string) => void
  onHoverField: (name: string | null) => void
}) {
  const ph = mapping.placeholder

  const [selectVal, setSelectVal] = useState<string>(() => {
    if (ph.startsWith('{{NUMBER_int'))  return '{{NUMBER_int}}'
    if (ph.startsWith('{{NUMBER_float')) return '{{NUMBER_float}}'
    if (CATALOG.find(c => c.placeholder === ph) || ph.startsWith('{{SELECT_RANDOM:')) return ph
    return '__CUSTOM__'
  })
  const [numMin, setNumMin] = useState<string>(() => {
    const m = ph.match(/^\{\{NUMBER_int:(\d*),(\d*)\}\}$/)
    return m ? m[1] : ''
  })
  const [numMax, setNumMax] = useState<string>(() => {
    const m = ph.match(/^\{\{NUMBER_int:(\d*),(\d*)\}\}$/)
    return m ? m[2] : ''
  })
  const [numDec, setNumDec] = useState<string>(() => {
    const m = ph.match(/^\{\{NUMBER_float:(\d+)\}\}$/)
    return m ? m[1] : ''
  })
  const [customPat, setCustomPat] = useState<string>(() =>
    !CATALOG.find(c => c.placeholder === ph) &&
    !ph.startsWith('{{SELECT_RANDOM:') &&
    !ph.startsWith('{{NUMBER_') ? ph : ''
  )

  function commit(sv: string, mn: string, mx: string, dc: string, cp: string) {
    let next: string
    if (sv === '__CUSTOM__') next = cp.trim() || '{{LOREM_sentence}}'
    else if (sv === '{{NUMBER_int}}') next = (mn || mx) ? `{{NUMBER_int:${mn || '1'},${mx || '99999'}}}` : sv
    else if (sv === '{{NUMBER_float}}') next = dc ? `{{NUMBER_float:${dc}}}` : sv
    else next = sv
    onUpdate(mapping.field.name, next)
  }

  const inputCls = 'bg-surface-base border border-surface-border/60 text-[9px] font-mono text-[var(--accent)] px-1 py-px rounded-sm outline-none focus:border-[var(--accent)]'

  return (
    <div
      className="group border-b border-surface-border/30 px-2 py-1.5 hover:bg-surface-card/40 cursor-default"
      onMouseEnter={() => onHoverField(mapping.field.name)}
      onMouseLeave={() => onHoverField(null)}
    >
      {/* Name row */}
      <div className="flex items-center gap-1 mb-1">
        <span className="flex-1 min-w-0 text-[10px] font-mono text-ink-secondary truncate" title={mapping.field.name}>
          {mapping.field.name}
        </span>
        <button
          className="shrink-0 opacity-0 group-hover:opacity-100 transition-opacity text-ink-dim hover:text-danger-bright"
          title="Remove field"
          onClick={() => onRemove(mapping.field.name)}
        >
          <X className="h-3 w-3" />
        </button>
      </div>

      {/* Placeholder select */}
      <select
        value={selectVal}
        className="w-full bg-surface-base border border-surface-border/60 text-[var(--accent)] text-[9px] font-mono rounded-sm px-1 py-px cursor-pointer outline-none focus:border-[var(--accent)]"
        onChange={(e) => {
          const v = e.target.value
          setSelectVal(v)
          commit(v, numMin, numMax, numDec, customPat)
        }}
      >
        <option value="__CUSTOM__">✏ Custom</option>
        {mapping.field.options && mapping.field.options.length > 0 && (
          <option value={`{{SELECT_RANDOM:${mapping.field.options.join('|')}}}`}>↻ Random option</option>
        )}
        {CATALOG_GROUPS.map(g => (
          <optgroup key={g.section} label={g.section}>
            {g.items.map(item => (
              <option key={item.placeholder} value={item.placeholder}>{item.label}</option>
            ))}
          </optgroup>
        ))}
      </select>

      {/* NUMBER_int params */}
      {selectVal === '{{NUMBER_int}}' && (
        <div className="flex items-center gap-1 mt-1">
          <span className="text-[8px] text-ink-muted">min</span>
          <input type="number" value={numMin} placeholder="1"
            className={`w-14 ${inputCls}`}
            onChange={(e) => { setNumMin(e.target.value); commit(selectVal, e.target.value, numMax, numDec, customPat) }}
          />
          <span className="text-[8px] text-ink-muted">max</span>
          <input type="number" value={numMax} placeholder="99999"
            className={`w-14 ${inputCls}`}
            onChange={(e) => { setNumMax(e.target.value); commit(selectVal, numMin, e.target.value, numDec, customPat) }}
          />
        </div>
      )}

      {/* NUMBER_float params */}
      {selectVal === '{{NUMBER_float}}' && (
        <div className="flex items-center gap-1 mt-1">
          <span className="text-[8px] text-ink-muted">dec</span>
          <input type="number" min={0} max={10} value={numDec} placeholder="2"
            className={`w-14 ${inputCls}`}
            onChange={(e) => { setNumDec(e.target.value); commit(selectVal, numMin, numMax, e.target.value, customPat) }}
          />
        </div>
      )}

      {/* Custom pattern */}
      {selectVal === '__CUSTOM__' && (
        <input type="text" value={customPat}
          placeholder="{{PERSON_first_name}} …"
          className={`mt-1 w-full ${inputCls}`}
          onChange={(e) => { setCustomPat(e.target.value); commit(selectVal, numMin, numMax, numDec, e.target.value) }}
        />
      )}
    </div>
  )
}

function FieldSidebar({
  mappings, onRemove, onUpdate, onHoverField, onHoverSubmit,
  onPickField, submitSelector, submitLabel, onPickSubmit,
}: {
  mappings: FieldMapping[]
  onRemove: (name: string) => void
  onUpdate: (name: string, placeholder: string) => void
  onHoverField: (name: string | null) => void
  onHoverSubmit: (on: boolean) => void
  onPickField: () => void
  submitSelector: string | null
  submitLabel: string | null
  onPickSubmit: () => void
}) {
  return (
    <div className="w-52 shrink-0 border-l border-surface-border flex flex-col bg-surface-panel overflow-hidden">
      {/* Submit button section */}
      <div
        className="px-2 py-1.5 border-b border-surface-border bg-surface-card/20 shrink-0"
        onMouseEnter={() => onHoverSubmit(true)}
        onMouseLeave={() => onHoverSubmit(false)}
      >
        <div className="text-[8px] font-semibold uppercase tracking-widest text-ink-muted mb-1">Submit</div>
        {submitSelector ? (
          <div className="flex items-center gap-1">
            <span className="flex-1 min-w-0 text-[9px] font-mono text-success-bright truncate" title={submitSelector}>
              {submitLabel || submitSelector}
            </span>
            <button
              className="shrink-0 text-ink-dim hover:text-[var(--accent)] transition-colors"
              title="Change submit button"
              onClick={onPickSubmit}
            >
              <Crosshair className="h-2.5 w-2.5" />
            </button>
          </div>
        ) : (
          <button
            className="flex items-center gap-1 text-[9px] font-mono text-warn-bright hover:opacity-80 transition-opacity"
            onClick={onPickSubmit}
          >
            <Crosshair className="h-2.5 w-2.5 shrink-0" />
            <span>Pick Submit</span>
          </button>
        )}
      </div>

      <div className="px-2 py-1 text-[9px] font-semibold uppercase tracking-widest text-ink-muted border-b border-surface-border shrink-0">
        Fields ({mappings.length})
      </div>

      <div className="flex-1 overflow-y-auto">
        {mappings.map((m) => (
          <FieldRowItem
            key={m.field.name}
            mapping={m}
            onUpdate={onUpdate}
            onRemove={onRemove}
            onHoverField={onHoverField}
          />
        ))}
      </div>

      <button
        className="shrink-0 flex items-center gap-1.5 px-2 py-1.5 text-[9px] font-mono font-semibold uppercase tracking-widest text-ink-dim hover:text-[var(--accent)] border-t border-surface-border transition-colors w-full"
        onClick={onPickField}
        title="Click an input on the page to add it"
      >
        <Crosshair className="h-3 w-3" />
        Pick Input
      </button>
    </div>
  )
}
