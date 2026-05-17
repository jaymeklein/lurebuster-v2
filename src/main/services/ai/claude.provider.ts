import Anthropic from '@anthropic-ai/sdk'
import type { IAIProvider } from './ai.interface'
import type { FormField, FieldMapping } from '@shared/types/field.types'
import { FAKER_PLACEHOLDERS } from './field-mapper'

export class ClaudeProvider implements IAIProvider {
  readonly type = 'claude'
  private client: Anthropic
  private model: string

  constructor(apiKey: string, model = 'claude-sonnet-4-6') {
    this.client = new Anthropic({ apiKey })
    this.model = model
  }

  async isReady(): Promise<boolean> {
    try {
      await this.client.models.list()
      return true
    } catch {
      return false
    }
  }

  async embed(_text: string): Promise<number[]> {
    throw new Error('Claude provider does not support raw embeddings — use local or ollama provider')
  }

  async mapFields(fields: FormField[]): Promise<FieldMapping[]> {
    const res = await this.client.messages.create({
      model: this.model,
      max_tokens: 1024,
      messages: [{
        role: 'user',
        content: `Map these HTML form fields to the most appropriate fake data placeholders.
Available placeholders: ${FAKER_PLACEHOLDERS.join(', ')}
Fields: ${JSON.stringify(fields)}
Reply ONLY with a JSON array: [{ "fieldName": string, "placeholder": string, "confidence": number }]`,
      }],
    })

    const text = res.content[0].type === 'text' ? res.content[0].text : '[]'
    let parsed: Array<{ fieldName: string; placeholder: string; confidence: number }> = []
    try {
      const jsonMatch = text.match(/\[[\s\S]*\]/)
      parsed = JSON.parse(jsonMatch ? jsonMatch[0] : text)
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
