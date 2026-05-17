import { Ollama } from 'ollama'
import type { IAIProvider } from './ai.interface'
import type { FormField, FieldMapping } from '@shared/types/field.types'
import { FAKER_PLACEHOLDERS } from './field-mapper'

export class OllamaProvider implements IAIProvider {
  readonly type = 'ollama'
  private client: Ollama
  private model: string

  constructor(host = 'http://localhost:11434', model = 'llama3') {
    this.client = new Ollama({ host })
    this.model = model
  }

  async isReady(): Promise<boolean> {
    try {
      await this.client.list()
      return true
    } catch {
      return false
    }
  }

  async embed(text: string): Promise<number[]> {
    const res = await this.client.embeddings({ model: this.model, prompt: text })
    return res.embedding
  }

  async mapFields(fields: FormField[]): Promise<FieldMapping[]> {
    const prompt = `Map these HTML form fields to fake data placeholders.
Available placeholders: ${FAKER_PLACEHOLDERS.join(', ')}
Fields: ${JSON.stringify(fields)}
Reply ONLY with a JSON array: [{ "fieldName": string, "placeholder": string, "confidence": number }]`

    const res = await this.client.generate({ model: this.model, prompt, stream: false })

    let parsed: Array<{ fieldName: string; placeholder: string; confidence: number }> = []
    try {
      parsed = JSON.parse(res.response)
    } catch {
      parsed = []
    }

    return fields.map((field) => {
      const match = parsed.find((p) => p.fieldName === field.name)
      return {
        field,
        placeholder: match?.placeholder ?? '{{LOREM_word}}',
        confidence: match?.confidence ?? 0,
        alternatives: [],
      }
    })
  }
}
