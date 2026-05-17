import { ipcMain } from 'electron'
import { z } from 'zod'
import { IPC } from '@shared/ipc-channels'
import { AttackerService } from '../services/attacker/attacker.service'

const AttackConfigSchema = z.object({
  url:             z.string().url(),
  method:          z.enum(['GET', 'POST', 'PUT', 'PATCH']),
  headers:         z.record(z.string()),
  body:            z.string(),
  threads:         z.number().int().min(1).max(50),
  requestCount:    z.number().int().min(0),
  delayMs:         z.number().int().min(0),
  proxyUrl:        z.string().optional(),
  evolutionEnabled: z.boolean().optional(),
  fieldMappings:   z.array(z.any()).optional(),
  headerRandomization: z.object({
    enabled:  z.boolean(),
    selected: z.array(z.string()),
  }).optional(),
})

export function registerAttackIPC(attacker: AttackerService, getLocale: () => string) {
  ipcMain.handle(IPC.ATTACK_START, async (_, raw) => {
    const parsed = AttackConfigSchema.parse(raw)
    const { evolutionEnabled, fieldMappings, ...config } = parsed
    attacker.start(config, getLocale(), {
      enabled: evolutionEnabled ?? false,
      mappings: fieldMappings ?? [],
    })
  })

  ipcMain.handle(IPC.ATTACK_STOP, async () => {
    attacker.stop()
  })
}
