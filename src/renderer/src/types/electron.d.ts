import type { AttackConfig } from '@shared/types/attack.types'
import type { PlaceholderGroup } from '../../../main/services/faker/provider.service'
import type { Template } from '@shared/types/template.types'
import type { FormField, FieldMapping } from '@shared/types/field.types'
import type { AIProviderConfig, AIProviderStatus } from '@shared/types/ai.types'
import type { MetricsSnapshot, LogEntry } from '@shared/types/metrics.types'
import type { GenerationReport } from '../../../main/services/evolution/genetic.optimizer'
import type { FillRecord, FieldFillRequest, CapturedSubmission } from '@shared/types/browser.types'

interface ElectronAPI {
  attack: {
    start: (config: Partial<AttackConfig>) => Promise<void>
    stop:  () => Promise<void>
  }
  templates: {
    list:   () => Promise<Template[]>
    save:   (t: Omit<Template, 'id' | 'createdAt' | 'updatedAt'>) => Promise<Template>
    delete: (id: string) => Promise<void>
    load:   (id: string) => Promise<Template | null>
  }
  scraper: {
    analyze: (url: string) => Promise<FormField[]>
  }
  ai: {
    mapFields:   (fields: FormField[]) => Promise<FieldMapping[]>
    setProvider: (config: AIProviderConfig) => Promise<void>
    status:      () => Promise<AIProviderStatus>
  }
  on: {
    metrics:         (cb: (s: MetricsSnapshot) => void) => () => void
    log:             (cb: (e: LogEntry) => void) => () => void
    evolutionUpdate: (cb: (r: GenerationReport) => void) => () => void
    proxyDead:       (cb: () => void) => () => void
  }
  faker: {
    list: (locale: string) => Promise<PlaceholderGroup[]>
  }
  proxy: {
    test: (url: string) => Promise<{ success: boolean; ip?: string; latencyMs?: number; error?: string }>
  }
  browser: {
    attach:       (id: number, fills: FillRecord[]) => Promise<void>
    detach:       (id: number) => Promise<void>
    getCookies:   (url: string) => Promise<string>
    genFill:      (requests: FieldFillRequest[]) => Promise<FillRecord[]>
    onSubmission: (cb: (s: CapturedSubmission) => void) => () => void
  }
  window: {
    minimize: () => void
    maximize: () => void
    close:    () => void
    setZoom:  (factor: number) => void
  }
}

declare global {
  interface Window {
    api: ElectronAPI
  }

  namespace JSX {
    interface IntrinsicElements {
      webview: React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> & {
        src?: string
        partition?: string
        ref?: React.Ref<Electron.WebviewTag>
        allowpopups?: string
      }
    }
  }
}

export {}
