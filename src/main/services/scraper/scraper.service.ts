import { BrowserWindow } from 'electron'
import type { FormField } from '@shared/types/field.types'

const SKIP_TYPES = new Set(['submit', 'button', 'reset', 'hidden', 'file', 'image'])
const LOAD_TIMEOUT_MS = 15_000

export async function scrapeFormFields(url: string): Promise<FormField[]> {
  const win = new BrowserWindow({
    show: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      javascript: true,
    },
  })

  try {
    return await Promise.race([
      doScrape(win, url),
      timeout(LOAD_TIMEOUT_MS, 'Page load timed out'),
    ])
  } finally {
    if (!win.isDestroyed()) win.destroy()
  }
}

async function doScrape(win: BrowserWindow, url: string): Promise<FormField[]> {
  await new Promise<void>((resolve, reject) => {
    win.webContents.once('did-finish-load', () => resolve())
    win.webContents.once('did-fail-load', (_, code, desc) =>
      reject(new Error(`Load failed: ${desc} (${code})`))
    )
    win.loadURL(url)
  })

  // Poll for inputs — SPAs may render async after did-finish-load
  const fields = await win.webContents.executeJavaScript(`
    (async function() {
      const SKIP = new Set(['submit','button','reset','hidden','file','image']);
      for (let i = 0; i < 10; i++) {
        const els = document.querySelectorAll('input:not([type]), input[type], textarea, select');
        const visible = Array.from(els).filter(el => !SKIP.has(el.type) && (el.name || el.id));
        if (visible.length > 0) break;
        await new Promise(r => setTimeout(r, 300));
      }
      return Array.from(
        document.querySelectorAll('input:not([type]), input[type], textarea, select')
      )
        .filter(el => {
          const t = el.type || '';
          return !SKIP.has(t) && (el.name || el.id);
        })
        .map(el => {
          const id   = el.id   || undefined;
          const name = el.name || el.id;
          const lbl  = document.querySelector('label[for="' + (id || '') + '"]');
          const type = el.tagName === 'TEXTAREA' ? 'textarea'
                     : el.tagName === 'SELECT'   ? 'select'
                     : (el.type || 'text');
          const options = el.tagName === 'SELECT'
            ? Array.from(el.options)
                .map(o => o.value)
                .filter(v => v && v.trim() !== '')
            : undefined;
          return {
            name,
            id,
            type,
            placeholder: el.placeholder || undefined,
            label: lbl ? lbl.textContent.trim() || undefined
                       : el.getAttribute('aria-label') || undefined,
            ariaLabel: el.getAttribute('aria-label') || undefined,
            required: el.required || el.hasAttribute('required'),
            options: options && options.length > 0 ? options : undefined,
          };
        });
    })()
  `)

  return fields as FormField[]
}

function timeout(ms: number, msg: string): Promise<never> {
  return new Promise((_, reject) => setTimeout(() => reject(new Error(msg)), ms))
}
