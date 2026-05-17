import path from 'path'
import type { IAIProvider } from './ai.interface'
import type { FormField, FieldMapping } from '@shared/types/field.types'
import { FAKER_CATEGORY_EMBEDDINGS } from './field-mapper'

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0, normA = 0, normB = 0
  for (let i = 0; i < a.length; i++) {
    dot   += a[i] * b[i]
    normA += a[i] * a[i]
    normB += b[i] * b[i]
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB))
}

export class LocalProvider implements IAIProvider {
  readonly type = 'local'
  private embedder: unknown = null
  private pipeline: ((task: string, model: string, opts?: unknown) => Promise<unknown>) | null = null

  async isReady(): Promise<boolean> {
    try {
      await this.getEmbedder()
      return true
    } catch {
      return false
    }
  }

  async embed(text: string): Promise<number[]> {
    const embedder = await this.getEmbedder()
    const output = await (embedder as (input: string, opts: unknown) => Promise<{ data: Float32Array }>)(
      text,
      { pooling: 'mean', normalize: true }
    )
    return Array.from(output.data)
  }

  async mapFields(fields: FormField[]): Promise<FieldMapping[]> {
    return Promise.all(
      fields.map(async (field) => {
        const fieldVec = await this.embed(buildDescriptor(field))

        const scored = FAKER_CATEGORY_EMBEDDINGS
          .map(({ placeholder, vector }) => ({
            placeholder,
            confidence: cosineSimilarity(fieldVec, vector),
          }))
          .sort((a, b) => b.confidence - a.confidence)

        return {
          field,
          placeholder: scored[0].placeholder,
          confidence: scored[0].confidence,
          alternatives: scored.slice(1, 4),
        }
      })
    )
  }

  private async getEmbedder(): Promise<unknown> {
    if (!this.embedder) {
      if (!this.pipeline) {
        const xeno = await import('@xenova/transformers') as {
          pipeline: (task: string, model: string) => Promise<unknown>
          env: { localModelPath: string }
        }
        // Point to bundled models; falls back to HuggingFace download if absent
        const resourcesPath = process.resourcesPath ?? path.join(__dirname, '../../../resources')
        xeno.env.localModelPath = path.join(resourcesPath, 'models') + path.sep
        this.pipeline = xeno.pipeline as never
      }
      this.embedder = await (this.pipeline as (task: string, model: string) => Promise<unknown>)(
        'feature-extraction',
        'Xenova/all-MiniLM-L6-v2'
      )
    }
    return this.embedder
  }
}

function buildDescriptor(field: FormField): string {
  return [field.label, field.placeholder, field.ariaLabel, field.name, field.type !== 'text' ? field.type : null]
    .filter(Boolean)
    .join(' ')
}
