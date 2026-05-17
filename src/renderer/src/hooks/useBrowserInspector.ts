import { useState, useRef, useCallback, useEffect, RefObject } from 'react'
import { useAttackStore } from '@/stores/attack.store'
import type { FormField, FieldMapping } from '@shared/types/field.types'
import type { FillRecord, CapturedSubmission } from '@shared/types/browser.types'

export type InspectorStatus =
  | 'idle'
  | 'analyzing'
  | 'overlay-ready'
  | 'picking-field'
  | 'picking-submit'
  | 'filling'
  | 'waiting-submit'
  | 'captured'
  | 'error'

export interface CatalogEntry { placeholder: string; label: string; section: string }

export const CATALOG: CatalogEntry[] = [
  // Person
  { placeholder: '{{PERSON_first_name}}',         label: 'First Name',      section: 'Person' },
  { placeholder: '{{PERSON_last_name}}',           label: 'Last Name',       section: 'Person' },
  { placeholder: '{{PERSON_full_name}}',           label: 'Full Name',       section: 'Person' },
  { placeholder: '{{PERSON_cpf}}',                 label: 'CPF',             section: 'Person' },
  // Contact
  { placeholder: '{{INTERNET_email}}',             label: 'Email',           section: 'Contact' },
  { placeholder: '{{INTERNET_password}}',          label: 'Password',        section: 'Contact' },
  { placeholder: '{{INTERNET_user_name}}',         label: 'Username',        section: 'Contact' },
  { placeholder: '{{INTERNET_url}}',               label: 'URL',             section: 'Contact' },
  { placeholder: '{{PHONE_number}}',               label: 'Phone Number',    section: 'Contact' },
  // Location
  { placeholder: '{{LOCATION_street_address}}',    label: 'Street Address',  section: 'Location' },
  { placeholder: '{{LOCATION_city}}',              label: 'City',            section: 'Location' },
  { placeholder: '{{LOCATION_state}}',             label: 'State / Region',  section: 'Location' },
  { placeholder: '{{LOCATION_zip_code}}',          label: 'Zip / CEP',       section: 'Location' },
  { placeholder: '{{LOCATION_country}}',           label: 'Country',         section: 'Location' },
  // Finance
  { placeholder: '{{FINANCE_credit_card_number}}', label: 'Credit Card No.', section: 'Finance' },
  { placeholder: '{{FINANCE_account_number}}',     label: 'Account Number',  section: 'Finance' },
  { placeholder: '{{FINANCE_routing_number}}',     label: 'Routing Number',  section: 'Finance' },
  { placeholder: '{{FINANCE_iban}}',               label: 'IBAN',            section: 'Finance' },
  { placeholder: '{{FINANCE_amount}}',             label: 'Amount',          section: 'Finance' },
  { placeholder: '{{FINANCE_pin}}',                label: 'PIN',             section: 'Finance' },
  // Number
  { placeholder: '{{NUMBER_int}}',                 label: 'Integer',         section: 'Number' },
  { placeholder: '{{NUMBER_float}}',               label: 'Decimal',         section: 'Number' },
  // Misc
  { placeholder: '{{DATE_birth_date}}',            label: 'Date of Birth',   section: 'Misc' },
  { placeholder: '{{LOREM_sentence}}',             label: 'Lorem Sentence',  section: 'Misc' },
]

// Pre-grouped catalog for <optgroup> rendering
export const CATALOG_GROUPS: Array<{ section: string; items: Array<{ placeholder: string; label: string }> }> = (() => {
  const seen = new Map<string, Array<{ placeholder: string; label: string }>>()
  for (const { section, placeholder, label } of CATALOG) {
    if (!seen.has(section)) seen.set(section, [])
    seen.get(section)!.push({ placeholder, label })
  }
  return [...seen.entries()].map(([section, items]) => ({ section, items }))
})()

export function useBrowserInspector(webviewRef: RefObject<Electron.WebviewTag | null>) {
  const { setConfig, setFieldMappings } = useAttackStore()
  const [status, setStatus]         = useState<InspectorStatus>('idle')
  const [error, setError]           = useState<string | null>(null)
  const [mappings, setMappings]     = useState<FieldMapping[]>([])
  const [fieldCount, setFieldCount] = useState(0)
  const [captureCount, setCaptureCount] = useState(0)
  const [submission, setSubmission] = useState<CapturedSubmission | null>(null)
  const [submitSelector, setSubmitSelector] = useState<string | null>(null)
  const [submitLabel, setSubmitLabel]       = useState<string | null>(null)
  const wcIdRef  = useRef<number | null>(null)
  const mappingsRef = useRef<FieldMapping[]>([])
  mappingsRef.current = mappings
  const statusRef = useRef<InspectorStatus>('idle')
  statusRef.current = status
  const submitSelectorRef = useRef<string | null>(null)
  submitSelectorRef.current = submitSelector

  // Subscribe to captured submissions from main process
  useEffect(() => {
    const unsub = window.api.browser.onSubmission((s) => {
      setSubmission(s)
      setCaptureCount(c => c + 1)
      applyToAttack(s)
      // Stay in waiting-submit to allow more captures; don't auto-switch tab
    })
    return unsub
  }, [])

  // Keep attack store in sync with captured mappings (for evolution)
  useEffect(() => { setFieldMappings(mappings) }, [mappings, setFieldMappings])

  // Esc from the outer Electron window while in picking mode.
  // The webview's in-page keydown handler only fires when the webview has focus,
  // but clicking the sidebar button leaves focus in the React UI. Handle Esc here
  // by firing the same console.log signal the in-page handler would have fired.
  useEffect(() => {
    if (status !== 'picking-field' && status !== 'picking-submit') return
    const onKeyDown = async (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      const wv = webviewRef.current
      if (!wv) return
      if (status === 'picking-submit') {
        await wv.executeJavaScript(
          `(function(){window.__lb_submit_gen=(window.__lb_submit_gen||0)+1;` +
          `document.body.style.cursor='';` +
          `var b=document.getElementById('__lb_submit_banner');if(b)b.remove();` +
          `var s=document.getElementById('__lb_submit_style');if(s)s.remove();` +
          `Array.from(document.querySelectorAll('.__lb_submit_pick')).forEach(function(e){e.classList.remove('__lb_submit_pick');});` +
          `console.log('__lb_submit:null');})()`
        ).catch(() => {})
      } else {
        await wv.executeJavaScript(
          `(function(){window.__lb_pick_gen=(window.__lb_pick_gen||0)+1;` +
          `document.body.style.cursor='';` +
          `var b=document.getElementById('__lb_pick_banner');if(b)b.remove();` +
          `var s=document.getElementById('__lb_pick_style');if(s)s.remove();` +
          `Array.from(document.querySelectorAll('.__lb_pickable')).forEach(function(e){e.classList.remove('__lb_pickable');});` +
          `console.log('__lb_pick:null');})()`
        ).catch(() => {})
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [status, webviewRef])

  // Detach debugger on unmount
  useEffect(() => {
    return () => {
      if (wcIdRef.current !== null) {
        window.api.browser.detach(wcIdRef.current).catch(() => {})
      }
    }
  }, [])

  const analyze = useCallback(async (_url: string) => {
    const wv = webviewRef.current
    if (!wv) return
    setStatus('analyzing')
    setError(null)
    setMappings([])
    setFieldCount(0)
    setCaptureCount(0)
    setSubmission(null)

    try {
      const fields = (await wv.executeJavaScript(WEBVIEW_SCRAPE_SCRIPT)) as FormField[]
      if (!fields || fields.length === 0) {
        setError('No form inputs found on this page.')
        setStatus('error')
        return
      }

      const aiMapped = await window.api.ai.mapFields(fields)
      const mapped = aiMapped.map((m) => {
        if (m.field.options && m.field.options.length > 0) {
          return { ...m, placeholder: `{{SELECT_RANDOM:${m.field.options.join('|')}}}` }
        }
        return m
      })
      setMappings(mapped)
      setFieldCount(mapped.length)

      // Detect submit button
      try {
        const rawSubmit = await wv.executeJavaScript(FIND_SUBMIT_SCRIPT)
        if (rawSubmit) {
          const sb = JSON.parse(rawSubmit as string) as { selector: string; label: string }
          setSubmitSelector(sb.selector)
          setSubmitLabel(sb.label)
        } else {
          setSubmitSelector(null)
          setSubmitLabel(null)
        }
      } catch {
        setSubmitSelector(null)
        setSubmitLabel(null)
      }

      setStatus('overlay-ready')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Analysis failed.')
      setStatus('error')
    }
  }, [])

  // Incremental analyze: scrape current page directly (same webview session) and add NEW fields only
  const analyzeIncremental = useCallback(async (_url: string) => {
    const wv = webviewRef.current
    if (!wv) return
    const prevStatus = statusRef.current
    setStatus('analyzing')
    setError(null)

    try {
      const fields = (await wv.executeJavaScript(WEBVIEW_SCRAPE_SCRIPT)) as FormField[]
      if (!fields || fields.length === 0) {
        setStatus(mappingsRef.current.length > 0 ? prevStatus : 'error')
        if (mappingsRef.current.length === 0) setError('No form inputs found on this page.')
        return
      }

      const existingNames = new Set(mappingsRef.current.map(m => m.field.name))
      const newFields = fields.filter(f => !existingNames.has(f.name))

      if (newFields.length === 0) {
        setStatus(prevStatus)
        return
      }

      const aiMapped = await window.api.ai.mapFields(newFields)
      const newMapped = aiMapped.map((m) => {
        if (m.field.options && m.field.options.length > 0) {
          return { ...m, placeholder: `{{SELECT_RANDOM:${m.field.options.join('|')}}}` }
        }
        return m
      })

      const merged = [...mappingsRef.current, ...newMapped]
      setMappings(merged)
      setFieldCount(merged.length)

      // Re-detect submit button in case the new step has a different one
      try {
        const rawSubmit = await wv.executeJavaScript(FIND_SUBMIT_SCRIPT)
        if (rawSubmit) {
          const sb = JSON.parse(rawSubmit as string) as { selector: string; label: string }
          setSubmitSelector(sb.selector)
          setSubmitLabel(sb.label)
        }
      } catch { /* keep existing submit */ }

      setStatus(prevStatus)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Incremental analysis failed.')
      setStatus('error')
    }
  }, [])

  const highlightField = useCallback(async (name: string | null) => {
    const wv = webviewRef.current
    if (!wv) return
    if (name === null) {
      await wv.executeJavaScript(
        `document.querySelectorAll('[data-lb-hl]').forEach(function(e){` +
        `e.style.outline=e.getAttribute('data-lb-hl-orig')||'';` +
        `e.style.outlineOffset='';` +
        `e.removeAttribute('data-lb-hl');e.removeAttribute('data-lb-hl-orig');})`
      ).catch(() => {})
    } else {
      const esc = name.replace(/\\/g, '\\\\').replace(/"/g, '\\"')
      await wv.executeJavaScript(
        `(function(){` +
        `document.querySelectorAll('[data-lb-hl]').forEach(function(e){` +
        `e.style.outline=e.getAttribute('data-lb-hl-orig')||'';` +
        `e.style.outlineOffset='';` +
        `e.removeAttribute('data-lb-hl');e.removeAttribute('data-lb-hl-orig');});` +
        `var el=document.querySelector('[name="${esc}"]')` +
        `||document.getElementById("${esc}")` +
        `||document.querySelector('[data-lb-id="${esc}"]');` +
        `if(!el)return;` +
        `el.setAttribute('data-lb-hl','1');` +
        `el.setAttribute('data-lb-hl-orig',el.style.outline||'');` +
        `el.style.outline='2px solid #f59e0b';` +
        `el.style.outlineOffset='2px';` +
        `el.scrollIntoView({behavior:'smooth',block:'nearest'});` +
        `})()`
      ).catch(() => {})
    }
  }, [webviewRef])

  const updatePlaceholder = useCallback((fieldName: string, placeholder: string) => {
    setMappings(prev => prev.map(m => m.field.name === fieldName ? { ...m, placeholder } : m))
  }, [])

  const highlightSubmit = useCallback(async (on: boolean) => {
    const wv = webviewRef.current
    if (!wv || !submitSelectorRef.current) return
    const esc = submitSelectorRef.current.replace(/\\/g, '\\\\').replace(/'/g, "\\'")
    if (on) {
      await wv.executeJavaScript(
        `(function(){var el=document.querySelector('${esc}');if(!el)return;` +
        `el.setAttribute('data-lb-hl','1');` +
        `el.setAttribute('data-lb-hl-orig',el.style.outline||'');` +
        `el.style.outline='2px solid #10b981';` +
        `el.style.outlineOffset='2px';` +
        `el.scrollIntoView({behavior:'smooth',block:'nearest'});})()`
      ).catch(() => {})
    } else {
      await wv.executeJavaScript(
        `(function(){var el=document.querySelector('${esc}');if(!el)return;` +
        `el.style.outline=el.getAttribute('data-lb-hl-orig')||'';` +
        `el.style.outlineOffset='';` +
        `el.removeAttribute('data-lb-hl');el.removeAttribute('data-lb-hl-orig');})()`
      ).catch(() => {})
    }
  }, [webviewRef])

  type PickedField = { name: string; type: string; options: string[] | null; id: string | null; required: boolean }

  // Enter pick-field mode — uses webview console-message event for reliable result delivery.
  // Injected script calls console.log('__lb_pick:<json>'); we listen for it on the element.
  const pickField = useCallback(async () => {
    const wv = webviewRef.current
    if (!wv) return
    setStatus('picking-field')
    try {
      // Increment gen first to kill any orphaned handlers
      await wv.executeJavaScript(PICK_FIELD_CANCEL_SCRIPT).catch(() => {})

      const picked = await new Promise<PickedField | null>((resolve) => {
        let done = false

        const timeout = setTimeout(() => {
          if (done) return
          done = true
          wv.removeEventListener('console-message', onConsole as EventListener)
          resolve(null)
        }, 120_000)

        function onConsole(e: Event) {
          const msg = (e as { message?: string }).message
          if (!msg?.startsWith('__lb_pick:')) return
          if (done) return
          done = true
          clearTimeout(timeout)
          wv.removeEventListener('console-message', onConsole as EventListener)
          const payload = msg.slice('__lb_pick:'.length)
          try { resolve(payload === 'null' ? null : JSON.parse(payload)) }
          catch { resolve(null) }
        }

        // Register listener BEFORE injecting the script
        wv.addEventListener('console-message', onConsole as EventListener)

        wv.executeJavaScript(PICK_FIELD_START_SCRIPT).catch(() => {
          if (done) return
          done = true
          clearTimeout(timeout)
          wv.removeEventListener('console-message', onConsole as EventListener)
          resolve(null)
        })
      })

      if (!picked || !picked.name) {
        await wv.executeJavaScript(PICK_FIELD_CANCEL_SCRIPT).catch(() => {})
        setStatus('overlay-ready')
        return
      }

      const newField: FormField = {
        name: picked.name,
        id: picked.id ?? undefined,
        type: picked.type,
        required: picked.required,
        options: picked.options ?? undefined,
      }

      const existingNames = new Set(mappingsRef.current.map(m => m.field.name))
      if (existingNames.has(newField.name)) {
        setStatus('overlay-ready')
        return
      }

      const [aiMapping] = await window.api.ai.mapFields([newField])
      const mapped: FieldMapping = newField.options && newField.options.length > 0
        ? { ...aiMapping, placeholder: `{{SELECT_RANDOM:${newField.options.join('|')}}}` }
        : aiMapping

      const merged = [...mappingsRef.current, mapped]
      setMappings(merged)
      setFieldCount(merged.length)
      setStatus('overlay-ready')
    } catch (e) {
      webviewRef.current?.executeJavaScript(PICK_FIELD_CANCEL_SCRIPT).catch(() => {})
      console.warn('[BrowserInspector] pick field failed:', e)
      setStatus('overlay-ready')
    }
  }, [webviewRef])

  const removeField = useCallback((fieldName: string) => {
    setMappings(prev => {
      const next = prev.filter(m => m.field.name !== fieldName)
      setFieldCount(next.length)
      return next
    })
  }, [])

  const pickSubmit = useCallback(async () => {
    const wv = webviewRef.current
    if (!wv) return
    const prevStatus = statusRef.current
    setStatus('picking-submit')
    try {
      await wv.executeJavaScript(PICK_SUBMIT_CANCEL_SCRIPT).catch(() => {})

      const result = await new Promise<{ selector: string; label: string } | null>((resolve) => {
        let done = false

        const timeout = setTimeout(() => {
          if (done) return
          done = true
          wv.removeEventListener('console-message', onConsole as EventListener)
          resolve(null)
        }, 120_000)

        function onConsole(e: Event) {
          const msg = (e as { message?: string }).message
          if (!msg?.startsWith('__lb_submit:')) return
          if (done) return
          done = true
          clearTimeout(timeout)
          wv.removeEventListener('console-message', onConsole as EventListener)
          const payload = msg.slice('__lb_submit:'.length)
          try { resolve(payload === 'null' ? null : JSON.parse(payload)) }
          catch { resolve(null) }
        }

        wv.addEventListener('console-message', onConsole as EventListener)

        wv.executeJavaScript(PICK_SUBMIT_START_SCRIPT).catch(() => {
          if (done) return
          done = true
          clearTimeout(timeout)
          wv.removeEventListener('console-message', onConsole as EventListener)
          resolve(null)
        })
      })

      if (result) {
        setSubmitSelector(result.selector)
        setSubmitLabel(result.label)
      }
      setStatus(prevStatus)
    } catch {
      await webviewRef.current?.executeJavaScript(PICK_SUBMIT_CANCEL_SCRIPT).catch(() => {})
      setStatus(prevStatus)
    }
  }, [webviewRef])

  const fillForm = useCallback(async () => {
    const wv = webviewRef.current
    if (!wv) return

    setStatus('filling')

    const requests = mappingsRef.current.map(m => ({
      fieldName:   m.field.name,
      placeholder: m.placeholder,
    }))

    if (requests.length === 0) {
      setStatus('overlay-ready')
      return
    }

    try {
      const fills: FillRecord[] = await window.api.browser.genFill(requests)

      const wcId = wv.getWebContentsId()
      wcIdRef.current = wcId
      await window.api.browser.attach(wcId, fills)

      await wv.executeJavaScript(buildFillScript(fills))

      // Auto-click submit button if we know its selector
      if (submitSelectorRef.current) {
        const esc = submitSelectorRef.current.replace(/\\/g, '\\\\').replace(/'/g, "\\'")
        await wv.executeJavaScript(
          `(function(){var el=document.querySelector('${esc}');if(el){el.click();return true;}return false;})()`
        ).catch(() => {})
      }

      setStatus('waiting-submit')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Fill failed.')
      setStatus('error')
    }
  }, [webviewRef])

  const stopTracking = useCallback(async () => {
    if (wcIdRef.current !== null) {
      await window.api.browser.detach(wcIdRef.current).catch(() => {})
      wcIdRef.current = null
    }
    setStatus('captured')
  }, [])

  const applyToAttack = useCallback(async (s: CapturedSubmission) => {
    try {
      const freshCookies = await window.api.browser.getCookies(s.url)
      const headers = { ...s.headers }
      if (freshCookies) headers['Cookie'] = freshCookies
      setConfig({
        url:     s.url,
        method:  s.method as never,
        headers,
        body:    s.body,
      })
    } catch (e) {
      console.error('[BrowserInspector] applyToAttack error:', e)
    }
  }, [setConfig])

  const reset = useCallback(async () => {
    if (wcIdRef.current !== null) {
      await window.api.browser.detach(wcIdRef.current).catch(() => {})
      wcIdRef.current = null
    }
    setStatus('idle')
    setError(null)
    setMappings([])
    setFieldCount(0)
    setCaptureCount(0)
    setSubmission(null)
    setSubmitSelector(null)
    setSubmitLabel(null)
  }, [])

  return {
    status,
    error,
    mappings,
    fieldCount,
    captureCount,
    submission,
    submitSelector,
    submitLabel,
    analyze,
    analyzeIncremental,
    highlightField,
    highlightSubmit,
    updatePlaceholder,
    pickField,
    pickSubmit,
    removeField,
    fillForm,
    stopTracking,
    reset,
  }
}

// ---------------------------------------------------------------------------
// Injected scripts (self-contained JS strings, no external deps)
// ---------------------------------------------------------------------------

// Scrape form fields directly from the live webview (preserves session/cookies/DOM state)
const WEBVIEW_SCRAPE_SCRIPT = `(async function() {
  var SKIP = new Set(['submit','button','reset','hidden','file','image']);
  for (var i = 0; i < 5; i++) {
    var probe = Array.from(
      document.querySelectorAll('input:not([type]),input[type],textarea,select')
    ).filter(function(el) { return !SKIP.has(el.type||'') && (el.name||el.id); });
    if (probe.length > 0) break;
    await new Promise(function(r) { setTimeout(r, 200); });
  }
  return Array.from(
    document.querySelectorAll('input:not([type]),input[type],textarea,select')
  )
    .filter(function(el) { return !SKIP.has(el.type||'') && (el.name||el.id); })
    .map(function(el) {
      var id   = el.id   || null;
      var name = el.name || el.id;
      var lbl  = id ? document.querySelector('label[for="'+id.replace(/"/g,'\\\\"')+'"]') : null;
      var type = el.tagName==='TEXTAREA' ? 'textarea'
               : el.tagName==='SELECT'   ? 'select'
               : (el.getAttribute('type')||'text');
      var opts = el.tagName==='SELECT'
        ? Array.from(el.options).map(function(o){return o.value;}).filter(Boolean)
        : null;
      return {
        name:        name,
        id:          id,
        type:        type,
        placeholder: el.placeholder || null,
        label:       lbl ? lbl.textContent.trim()||null : el.getAttribute('aria-label'),
        ariaLabel:   el.getAttribute('aria-label'),
        required:    !!(el.required||el.hasAttribute('required')),
        options:     opts && opts.length>0 ? opts : null,
      };
    });
})()`

// Pick-field mode — uses console.log to push the result back to the React side via the
// webview's 'console-message' event. Generation counter invalidates stale handlers.
const PICK_FIELD_START_SCRIPT = `(function() {
  var _log = console.log.bind(console);
  window.__lb_pick_gen = (window.__lb_pick_gen || 0) + 1;
  var gen = window.__lb_pick_gen;

  // Always wipe leftover visual state before starting
  document.body.style.cursor = 'crosshair';
  var oldB = document.getElementById('__lb_pick_banner'); if (oldB) oldB.remove();
  var oldS = document.getElementById('__lb_pick_style');  if (oldS) oldS.remove();
  Array.from(document.querySelectorAll('.__lb_pickable')).forEach(function(el) {
    el.classList.remove('__lb_pickable');
  });

  var banner = document.createElement('div');
  banner.id = '__lb_pick_banner';
  banner.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:2147483646;' +
    'background:#07080d;border-bottom:2px solid #f59e0b;color:#fbbf24;' +
    'font:700 11px/2 monospace;text-align:center;pointer-events:none;';
  banner.textContent = '[ LureBuster ] Click any input to add it — Esc to cancel';
  document.body.appendChild(banner);

  var hs = document.createElement('style');
  hs.id = '__lb_pick_style';
  hs.textContent =
    '@keyframes __lb_pk{0%,100%{outline-color:#f59e0b}50%{outline-color:#fbbf24}}' +
    '.__lb_pickable{outline:2px solid #f59e0b!important;outline-offset:2px!important;' +
    'cursor:pointer!important;animation:__lb_pk 1s ease-in-out infinite!important}';
  document.head.appendChild(hs);

  Array.from(document.querySelectorAll('input,textarea,select')).forEach(function(el) {
    if (!el.closest('.lb-badge')) el.classList.add('__lb_pickable');
  });

  function cleanup() {
    document.body.style.cursor = '';
    var b = document.getElementById('__lb_pick_banner'); if (b) b.remove();
    var s = document.getElementById('__lb_pick_style');  if (s) s.remove();
    Array.from(document.querySelectorAll('.__lb_pickable')).forEach(function(el) {
      el.classList.remove('__lb_pickable');
    });
  }

  function handler(e) {
    if (window.__lb_pick_gen !== gen) {
      document.removeEventListener('click', handler, true);
      document.removeEventListener('keydown', escHandler, true);
      return;
    }
    var el = e.target;
    if (!['INPUT','TEXTAREA','SELECT'].includes(el.tagName)) {
      el = e.target.closest('input,textarea,select');
    }
    if (!el || el.closest('.lb-badge')) return;
    e.preventDefault(); e.stopPropagation();
    document.removeEventListener('click', handler, true);
    document.removeEventListener('keydown', escHandler, true);
    cleanup();
    var name = el.name || el.id || '';
    if (!name) {
      var syn = el.getAttribute('data-lb-id');
      if (!syn) { syn = '__lb_' + Date.now(); el.setAttribute('data-lb-id', syn); }
      name = syn;
    }
    _log('__lb_pick:' + JSON.stringify({
      name: name,
      type: el.tagName === 'SELECT' ? 'select' : (el.getAttribute('type') || 'text'),
      options: el.tagName === 'SELECT'
        ? Array.from(el.options).map(function(o) { return o.value; }).filter(Boolean)
        : null,
      id: el.id || null,
      required: !!(el.required || el.hasAttribute('required')),
    }));
  }

  function escHandler(e) {
    if (e.key !== 'Escape') return;
    if (window.__lb_pick_gen !== gen) {
      document.removeEventListener('click', handler, true);
      document.removeEventListener('keydown', escHandler, true);
      return;
    }
    document.removeEventListener('click', handler, true);
    document.removeEventListener('keydown', escHandler, true);
    cleanup();
    _log('__lb_pick:null');
  }

  document.addEventListener('click', handler, true);
  document.addEventListener('keydown', escHandler, true);
})()`

// Cancel script: increments generation (invalidates any live handlers) and cleans up visual state.
// Does NOT fire console.log — the React side resolves on its own (timeout or explicit cancel).
const PICK_FIELD_CANCEL_SCRIPT =
  'window.__lb_pick_gen=(window.__lb_pick_gen||0)+1;' +
  'document.body.style.cursor="";' +
  'var b=document.getElementById("__lb_pick_banner");if(b)b.remove();' +
  'var s=document.getElementById("__lb_pick_style");if(s)s.remove();' +
  'Array.from(document.querySelectorAll(".__lb_pickable")).forEach(function(e){e.classList.remove("__lb_pickable");});'

// Returns JSON string { selector, label } for the first submit button found, or null.
const FIND_SUBMIT_SCRIPT = `(function() {
  var candidates = [
    document.querySelector('button[type="submit"]'),
    document.querySelector('input[type="submit"]'),
    document.querySelector('button:not([type])'),
    document.querySelector('button'),
  ].filter(Boolean);
  if (!candidates.length) return null;
  var btn = candidates[0];
  var label = (btn.textContent || '').trim() || btn.value || btn.getAttribute('aria-label') || 'Submit';
  if (label.length > 30) label = label.slice(0, 30) + '…';
  var sel;
  if (btn.id) sel = '#' + btn.id;
  else if (btn.getAttribute('name')) sel = '[name="' + btn.getAttribute('name').replace(/"/g,'\\\\"') + '"]';
  else if (btn.type === 'submit') sel = btn.tagName.toLowerCase() + '[type="submit"]';
  else sel = btn.tagName.toLowerCase();
  return JSON.stringify({ selector: sel, label: label });
})()`

// Pick-submit mode — highlights buttons; pushes result via console.log('__lb_submit:<json>').
const PICK_SUBMIT_START_SCRIPT = `(function() {
  var _log = console.log.bind(console);
  window.__lb_submit_gen = (window.__lb_submit_gen || 0) + 1;
  var gen = window.__lb_submit_gen;

  document.body.style.cursor = 'crosshair';
  var oldB = document.getElementById('__lb_submit_banner'); if (oldB) oldB.remove();
  var oldS = document.getElementById('__lb_submit_style');  if (oldS) oldS.remove();
  Array.from(document.querySelectorAll('.__lb_submit_pick')).forEach(function(el) {
    el.classList.remove('__lb_submit_pick');
  });

  var banner = document.createElement('div');
  banner.id = '__lb_submit_banner';
  banner.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:2147483646;' +
    'background:#07080d;border-bottom:2px solid #10b981;color:#34d399;' +
    'font:700 11px/2 monospace;text-align:center;pointer-events:none;';
  banner.textContent = '[ LureBuster ] Click any button to set as Submit — Esc to cancel';
  document.body.appendChild(banner);

  var hs = document.createElement('style');
  hs.id = '__lb_submit_style';
  hs.textContent =
    '@keyframes __lb_sb{0%,100%{outline-color:#10b981}50%{outline-color:#34d399}}' +
    '.__lb_submit_pick{outline:2px solid #10b981!important;outline-offset:2px!important;' +
    'cursor:pointer!important;animation:__lb_sb 1s ease-in-out infinite!important}';
  document.head.appendChild(hs);

  Array.from(document.querySelectorAll('button,input[type="submit"],input[type="button"]')).forEach(function(el) {
    if (!el.closest('.lb-badge')) el.classList.add('__lb_submit_pick');
  });

  function cleanup() {
    document.body.style.cursor = '';
    var b = document.getElementById('__lb_submit_banner'); if (b) b.remove();
    var s = document.getElementById('__lb_submit_style');  if (s) s.remove();
    Array.from(document.querySelectorAll('.__lb_submit_pick')).forEach(function(el) {
      el.classList.remove('__lb_submit_pick');
    });
  }

  function handler(e) {
    if (window.__lb_submit_gen !== gen) {
      document.removeEventListener('click', handler, true);
      document.removeEventListener('keydown', escHandler, true);
      return;
    }
    var el = e.target;
    var btn = ['BUTTON','INPUT'].includes(el.tagName) ? el
            : e.target.closest('button,input[type="submit"],input[type="button"]');
    if (!btn) return;
    e.preventDefault(); e.stopPropagation();
    document.removeEventListener('click', handler, true);
    document.removeEventListener('keydown', escHandler, true);
    cleanup();
    var label = (btn.textContent || '').trim() || btn.value || btn.getAttribute('aria-label') || 'Submit';
    if (label.length > 30) label = label.slice(0, 30) + '…';
    var sel;
    if (btn.id) sel = '#' + btn.id;
    else if (btn.getAttribute('name')) sel = '[name="' + btn.getAttribute('name').replace(/"/g,'\\\\"') + '"]';
    else if (btn.type === 'submit') sel = btn.tagName.toLowerCase() + '[type="submit"]';
    else sel = btn.tagName.toLowerCase();
    _log('__lb_submit:' + JSON.stringify({ selector: sel, label: label }));
  }

  function escHandler(e) {
    if (e.key !== 'Escape') return;
    if (window.__lb_submit_gen !== gen) {
      document.removeEventListener('click', handler, true);
      document.removeEventListener('keydown', escHandler, true);
      return;
    }
    document.removeEventListener('click', handler, true);
    document.removeEventListener('keydown', escHandler, true);
    cleanup();
    _log('__lb_submit:null');
  }

  document.addEventListener('click', handler, true);
  document.addEventListener('keydown', escHandler, true);
})()`

const PICK_SUBMIT_CANCEL_SCRIPT =
  'window.__lb_submit_gen=(window.__lb_submit_gen||0)+1;' +
  'document.body.style.cursor="";' +
  'var b=document.getElementById("__lb_submit_banner");if(b)b.remove();' +
  'var s=document.getElementById("__lb_submit_style");if(s)s.remove();' +
  'Array.from(document.querySelectorAll(".__lb_submit_pick")).forEach(function(e){e.classList.remove("__lb_submit_pick");});'

function buildFillScript(fills: FillRecord[]): string {
  const fillsJson = JSON.stringify(fills.map(f => ({
    n: f.fieldName,
    v: f.filledValue,
  })))

  // querySelector('[name="..."]') can throw SyntaxError for field names that contain
  // CSS-special characters like [ ] \ (common in PHP bracket notation: "user[email]").
  // Wrap every lookup in try/catch so a bad selector for one field never aborts the rest.
  return `(function() {
  var fills = ${fillsJson};
  fills.forEach(function(f) {
    var esc = f.n.replace(/"/g, '\\\\"');
    var el = null;
    try { el = document.querySelector('[name="'+esc+'"]'); } catch(e){}
    if (!el) el = document.getElementById(f.n);
    if (!el) { try { el = document.querySelector('[data-lb-id="'+esc+'"]'); } catch(e){} }
    if (!el) return;
    try {
      var tag = el.tagName;
      var proto = tag === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype
                : tag === 'SELECT'   ? window.HTMLSelectElement.prototype
                : window.HTMLInputElement.prototype;
      var desc = Object.getOwnPropertyDescriptor(proto, 'value');
      if (desc && desc.set) desc.set.call(el, f.v);
      else el.value = f.v;
      el.dispatchEvent(new Event('input',  { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    } catch(e){}
  });
  return fills.length;
})()`
}
