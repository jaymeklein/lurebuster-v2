export type AIProviderType = 'local' | 'ollama' | 'claude'

export interface AIProviderConfig {
  type: AIProviderType
  ollamaUrl?: string
  ollamaModel?: string
  claudeApiKey?: string
  claudeModel?: string
}

export interface AIProviderStatus {
  type: AIProviderType
  ready: boolean
  modelLoaded?: boolean
  error?: string
}
