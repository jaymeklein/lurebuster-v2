export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH'

export interface HeaderRandomization {
  enabled: boolean
  selected: string[]
}

export interface AttackConfig {
  url: string
  method: HttpMethod
  headers: Record<string, string>
  body: string
  threads: number
  requestCount: number
  delayMs: number
  proxyUrl?: string
  templateId?: string
  headerRandomization?: HeaderRandomization
}

export interface AttackStatus {
  running: boolean
  startedAt?: number
  stoppedAt?: number
  proxyDead?: boolean
}
