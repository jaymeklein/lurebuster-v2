import { ipcMain } from 'electron'
import { IPC } from '@shared/ipc-channels'
import { ProviderService } from '../services/faker/provider.service'

export function registerFakerIPC() {
  ipcMain.handle(IPC.FAKER_LIST, (_, locale: string) => {
    const svc = new ProviderService(locale)
    return svc.listPlaceholders()
  })
}
