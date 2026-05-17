import type { FormField, FieldMapping } from '@shared/types/field.types'

export interface IAIProvider {
  readonly type: string
  isReady(): Promise<boolean>
  embed(text: string): Promise<number[]>
  mapFields(fields: FormField[]): Promise<FieldMapping[]>
}
