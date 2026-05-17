import { create } from 'zustand'
import type { Template } from '@shared/types/template.types'

interface TemplateStore {
  templates:    Template[]
  selected:     Template | null
  setTemplates: (ts: Template[]) => void
  select:       (t: Template | null) => void
  upsert:       (t: Template) => void
  remove:       (id: string) => void
}

export const useTemplateStore = create<TemplateStore>((set) => ({
  templates: [],
  selected:  null,

  setTemplates: (templates) => set({ templates }),
  select:       (selected)  => set({ selected }),
  upsert: (t) => set((s) => {
    const idx = s.templates.findIndex((x) => x.id === t.id)
    if (idx >= 0) {
      const updated = [...s.templates]
      updated[idx] = t
      return { templates: updated }
    }
    return { templates: [...s.templates, t] }
  }),
  remove: (id) => set((s) => ({
    templates: s.templates.filter((t) => t.id !== id),
    selected: s.selected?.id === id ? null : s.selected,
  })),
}))
