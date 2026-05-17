import Store from 'electron-store'
import { randomUUID } from 'crypto'
import { TemplateSchema, type Template } from './template.schema'

const store = new Store<{ templates: Template[] }>({
  name: 'templates',
  defaults: { templates: [] },
})

export const templateService = {
  list: (): Template[] => store.get('templates'),

  save(data: Omit<Template, 'id' | 'createdAt' | 'updatedAt'>): Template {
    const now = Date.now()
    const template = TemplateSchema.parse({
      ...data,
      id: randomUUID(),
      createdAt: now,
      updatedAt: now,
    })
    store.set('templates', [...store.get('templates'), template])
    return template
  },

  update(id: string, data: Partial<Template>): Template {
    const templates = store.get('templates')
    const idx = templates.findIndex((t) => t.id === id)
    if (idx === -1) throw new Error(`Template ${id} not found`)
    const updated = TemplateSchema.parse({
      ...templates[idx],
      ...data,
      updatedAt: Date.now(),
    })
    templates[idx] = updated
    store.set('templates', templates)
    return updated
  },

  delete(id: string) {
    store.set('templates', store.get('templates').filter((t) => t.id !== id))
  },
}
