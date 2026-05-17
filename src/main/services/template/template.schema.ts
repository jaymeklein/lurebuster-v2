import { z } from 'zod'

export const TemplateSchema = z.object({
  id:          z.string().uuid(),
  name:        z.string().min(1).max(100),
  description: z.string().optional(),
  url:         z.string().url(),
  method:      z.enum(['GET', 'POST', 'PUT', 'PATCH']),
  headers:     z.record(z.string()),
  body:        z.string(),
  locale:      z.string().default('pt_BR'),
  createdAt:   z.number(),
  updatedAt:   z.number(),
})

export type Template = z.infer<typeof TemplateSchema>
