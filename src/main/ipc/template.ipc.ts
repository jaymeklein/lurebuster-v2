import { ipcMain } from 'electron'
import { IPC } from '@shared/ipc-channels'
import { templateService } from '../services/template/template.service'

export function registerTemplateIPC() {
  ipcMain.handle(IPC.TEMPLATE_LIST,   () => templateService.list())
  ipcMain.handle(IPC.TEMPLATE_SAVE,   (_, data) => templateService.save(data))
  ipcMain.handle(IPC.TEMPLATE_DELETE, (_, id: string) => templateService.delete(id))
  ipcMain.handle(IPC.TEMPLATE_LOAD,   (_, id: string) => {
    return templateService.list().find((t) => t.id === id) ?? null
  })
}
