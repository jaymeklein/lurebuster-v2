import type { HttpMethod } from './attack.types'

export interface Template {
  id: string
  name: string
  description?: string
  url: string
  method: HttpMethod
  headers: Record<string, string>
  body: string
  locale: string
  createdAt: number
  updatedAt: number
}
