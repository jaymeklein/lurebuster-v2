import { ipcMain } from 'electron'
import { IPC } from '@shared/ipc-channels'
import type { IAIProvider } from '../services/ai/ai.interface'
import type { FormField } from '@shared/types/field.types'
import type { AIProviderConfig } from '@shared/types/ai.types'

export function registerAIIPC(
  getProvider: () => IAIProvider,
  setProvider: (c: AIProviderConfig) => void
) {
  ipcMain.handle(IPC.AI_MAP_FIELDS, (_, fields: FormField[]) => {
    return getProvider().mapFields(fields)
  })

  ipcMain.handle(IPC.AI_PROVIDER_STATUS, async () => {
    const p = getProvider()
    const ready = await p.isReady()
    return { type: p.type, ready }
  })

  ipcMain.handle(IPC.AI_SET_PROVIDER, (_, config: AIProviderConfig) => {
    setProvider(config)
  })
}
