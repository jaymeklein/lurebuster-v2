import { ipcMain } from 'electron'
import { fetch, ProxyAgent } from 'undici'
import { IPC } from '@shared/ipc-channels'

export function registerProxyIPC(): void {
  ipcMain.handle(IPC.PROXY_TEST, async (_, proxyUrl: string) => {
    const start = Date.now()
    try {
      const normalized = proxyUrl ? (proxyUrl.includes('://') ? proxyUrl : `http://${proxyUrl}`) : ''
      const dispatcher = normalized ? new ProxyAgent(normalized) : undefined
      const res = await (fetch as Function)('https://api.ipify.org?format=json', {
        dispatcher,
        signal: AbortSignal.timeout(10_000),
      })
      const data = (await res.json()) as { ip: string }
      return { success: true, ip: data.ip, latencyMs: Date.now() - start }
    } catch (e: unknown) {
      return {
        success: false,
        error: e instanceof Error ? e.message : String(e),
        latencyMs: Date.now() - start,
      }
    }
  })
}
