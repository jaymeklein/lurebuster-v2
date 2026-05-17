import { ipcMain } from 'electron'
import { IPC } from '@shared/ipc-channels'
import { DebuggerService } from '../services/browser/debugger.service'
import type { FillRecord, FieldFillRequest } from '@shared/types/browser.types'

export function registerBrowserIPC(svc: DebuggerService): void {
  ipcMain.handle(IPC.BROWSER_ATTACH, (_, webContentsId: number, fillRecords: FillRecord[]) => {
    svc.attach(webContentsId, fillRecords)
  })

  ipcMain.handle(IPC.BROWSER_DETACH, (_, webContentsId: number) => {
    svc.detach(webContentsId)
  })

  ipcMain.handle(IPC.BROWSER_GET_COOKIES, (_, url: string) => {
    return svc.getCookies(url)
  })

  ipcMain.handle(IPC.BROWSER_GEN_FILL, (_, requests: FieldFillRequest[]) => {
    return svc.generateFillValues(requests)
  })
}
