import { contextBridge, ipcRenderer } from 'electron'
import { IPC } from '@shared/ipc-channels'

contextBridge.exposeInMainWorld('api', {
  attack: {
    start: (config: unknown) => ipcRenderer.invoke(IPC.ATTACK_START, config),
    stop:  ()                 => ipcRenderer.invoke(IPC.ATTACK_STOP),
  },
  templates: {
    list:   ()              => ipcRenderer.invoke(IPC.TEMPLATE_LIST),
    save:   (t: unknown)    => ipcRenderer.invoke(IPC.TEMPLATE_SAVE, t),
    delete: (id: string)    => ipcRenderer.invoke(IPC.TEMPLATE_DELETE, id),
    load:   (id: string)    => ipcRenderer.invoke(IPC.TEMPLATE_LOAD, id),
  },
  scraper: {
    analyze: (url: string)  => ipcRenderer.invoke(IPC.SCRAPER_ANALYZE, url),
  },
  ai: {
    mapFields:   (fields: unknown) => ipcRenderer.invoke(IPC.AI_MAP_FIELDS, fields),
    setProvider: (config: unknown) => ipcRenderer.invoke(IPC.AI_SET_PROVIDER, config),
    status:      ()                => ipcRenderer.invoke(IPC.AI_PROVIDER_STATUS),
  },
  on: {
    metrics: (cb: (s: unknown) => void) => {
      ipcRenderer.on(IPC.ATTACK_METRICS, (_, s) => cb(s))
      return () => ipcRenderer.removeAllListeners(IPC.ATTACK_METRICS)
    },
    log: (cb: (e: unknown) => void) => {
      ipcRenderer.on(IPC.ATTACK_LOG, (_, e) => cb(e))
      return () => ipcRenderer.removeAllListeners(IPC.ATTACK_LOG)
    },
    evolutionUpdate: (cb: (r: unknown) => void) => {
      ipcRenderer.on(IPC.EVOLUTION_UPDATE, (_, r) => cb(r))
      return () => ipcRenderer.removeAllListeners(IPC.EVOLUTION_UPDATE)
    },
    proxyDead: (cb: () => void) => {
      ipcRenderer.on(IPC.ATTACK_PROXY_DEAD, () => cb())
      return () => ipcRenderer.removeAllListeners(IPC.ATTACK_PROXY_DEAD)
    },
  },
  proxy: {
    test: (url: string) => ipcRenderer.invoke(IPC.PROXY_TEST, url),
  },
  browser: {
    attach:     (id: number, fills: unknown[]) => ipcRenderer.invoke(IPC.BROWSER_ATTACH, id, fills),
    detach:     (id: number)                   => ipcRenderer.invoke(IPC.BROWSER_DETACH, id),
    getCookies: (url: string)                  => ipcRenderer.invoke(IPC.BROWSER_GET_COOKIES, url),
    genFill:    (requests: unknown[])          => ipcRenderer.invoke(IPC.BROWSER_GEN_FILL, requests),
    onSubmission: (cb: (s: unknown) => void) => {
      ipcRenderer.on(IPC.BROWSER_SUBMISSION, (_, s) => cb(s))
      return () => ipcRenderer.removeAllListeners(IPC.BROWSER_SUBMISSION)
    },
  },
  faker: {
    list: (locale: string) => ipcRenderer.invoke(IPC.FAKER_LIST, locale),
  },
  window: {
    minimize: () => ipcRenderer.send('window:minimize'),
    maximize: () => ipcRenderer.send('window:maximize'),
    close:    () => ipcRenderer.send('window:close'),
    setZoom:  (factor: number) => ipcRenderer.send('window:set-zoom', factor),
  },
})
