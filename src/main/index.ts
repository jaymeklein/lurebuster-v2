import { app, BrowserWindow, shell, ipcMain } from 'electron'
import { join } from 'path'
import { AttackerService } from './services/attacker/attacker.service'
import { LocalProvider } from './services/ai/local.provider'
import { OllamaProvider } from './services/ai/ollama.provider'
import { ClaudeProvider } from './services/ai/claude.provider'
import { precomputeEmbeddings } from './services/ai/field-mapper'
import { registerAttackIPC } from './ipc/attack.ipc'
import { registerTemplateIPC } from './ipc/template.ipc'
import { registerScraperIPC } from './ipc/scraper.ipc'
import { registerAIIPC } from './ipc/ai.ipc'
import { registerBrowserIPC } from './ipc/browser.ipc'
import { registerProxyIPC } from './ipc/proxy.ipc'
import { registerFakerIPC } from './ipc/faker.ipc'
import { DebuggerService } from './services/browser/debugger.service'
import type { IAIProvider } from './services/ai/ai.interface'
import type { AIProviderConfig } from '@shared/types/ai.types'

let mainWindow: BrowserWindow | null = null
let currentLocale = 'pt_BR'
let currentProvider: IAIProvider = new LocalProvider()

function createWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 600,
    show: false,
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: '#07080d',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true,
    },
  })

  win.on('ready-to-show', () => {
    win.show()
  })

  // Electron's guest view machinery adds ~10 internal did-stop-loading listeners
  // to the guest WebContents before our code even touches it. Raise the cap so
  // the benign warning doesn't fire when we add our one extra listener.
  win.webContents.on('did-attach-webview', (_, guestWebContents) => {
    guestWebContents.setMaxListeners(20)
  })

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })

  if (process.env.ELECTRON_RENDERER_URL) {
    win.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'))
  }

  return win
}

function buildProvider(config: AIProviderConfig): IAIProvider {
  switch (config.type) {
    case 'ollama':
      return new OllamaProvider(config.ollamaUrl, config.ollamaModel)
    case 'claude':
      if (!config.claudeApiKey) throw new Error('Claude API key required')
      return new ClaudeProvider(config.claudeApiKey, config.claudeModel)
    default:
      return new LocalProvider()
  }
}

app.whenReady().then(async () => {
  mainWindow = createWindow()

  const attacker = new AttackerService(mainWindow)
  const debuggerSvc = new DebuggerService(mainWindow)

  registerAttackIPC(attacker, () => currentLocale)
  registerTemplateIPC()
  registerScraperIPC()
  registerBrowserIPC(debuggerSvc)
  registerProxyIPC()
  registerFakerIPC()
  registerAIIPC(
    () => currentProvider,
    (config) => { currentProvider = buildProvider(config) }
  )

  ipcMain.on('window:minimize', () => mainWindow?.minimize())
  ipcMain.on('window:maximize', () => {
    if (mainWindow?.isMaximized()) mainWindow.unmaximize()
    else mainWindow?.maximize()
  })
  ipcMain.on('window:close', () => mainWindow?.close())
  ipcMain.on('window:set-zoom', (_, factor: number) => {
    mainWindow?.webContents.setZoomFactor(factor)
  })

  const localProvider = new LocalProvider()
  precomputeEmbeddings((text) => localProvider.embed(text))
    .then(() => console.log('[AI] Embedding index ready'))
    .catch((e) => console.warn('[AI] Precompute failed:', e))

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      mainWindow = createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
