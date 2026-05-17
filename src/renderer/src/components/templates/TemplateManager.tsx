import { useEffect, useState } from 'react'
import { Button }    from '@/components/ui/button'
import { Badge }     from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { useTemplateStore } from '@/stores/template.store'
import { useAttackStore }   from '@/stores/attack.store'
import { TemplateEditor }   from './TemplateEditor'
import { Plus, Trash2, ArrowRight, FileText } from 'lucide-react'
import type { Template } from '@shared/types/template.types'

export function TemplateManager() {
  const { templates, selected, setTemplates, select, remove } = useTemplateStore()
  const { setConfig } = useAttackStore()
  const [editing, setEditing] = useState(false)
  const [editTarget, setEditTarget] = useState<Template | null>(null)

  useEffect(() => {
    window.api.templates.list().then(setTemplates).catch(console.error)
  }, [])

  async function deleteTemplate(id: string) {
    await window.api.templates.delete(id)
    remove(id)
  }

  function applyTemplate(t: Template) {
    setConfig({
      url: t.url,
      method: t.method,
      headers: t.headers,
      body: t.body,
    })
  }

  function openNew() {
    setEditTarget(null)
    setEditing(true)
  }

  if (editing) {
    return (
      <TemplateEditor
        template={editTarget}
        onClose={() => setEditing(false)}
      />
    )
  }

  return (
    <div className="flex flex-col h-full gap-4">
      <div className="flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-widest text-ink-muted">
            Templates
          </span>
          <Badge variant="outline">{templates.length}</Badge>
        </div>
        <Button size="sm" onClick={openNew}>
          <Plus className="h-3.5 w-3.5 mr-1.5" />
          New
        </Button>
      </div>

      <ScrollArea className="flex-1">
        <div className="space-y-1.5 pr-1">
          {templates.map((t) => (
            <div
              key={t.id}
              onClick={() => select(t)}
              className={`border p-3 cursor-pointer transition-all
                ${selected?.id === t.id
                  ? 'border-[var(--accent)] bg-[var(--accent-dim)]'
                  : 'border-surface-border bg-surface-panel hover:border-surface-border-bright'
                }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-ink-primary truncate">{t.name}</p>
                  {t.description && (
                    <p className="text-[11px] font-mono text-ink-muted mt-0.5 truncate">{t.description}</p>
                  )}
                  <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                    <Badge variant="outline">{t.method}</Badge>
                    <span className="font-mono text-[10px] text-ink-muted truncate max-w-[18rem]">{t.url}</span>
                    <Badge variant="muted">{t.locale}</Badge>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={(e) => { e.stopPropagation(); applyTemplate(t) }}
                    title="Apply to attack"
                  >
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost-danger"
                    size="icon-sm"
                    onClick={(e) => { e.stopPropagation(); deleteTemplate(t.id) }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          ))}

          {templates.length === 0 && (
            <div className="flex flex-col items-center justify-center h-48 gap-3 text-ink-dim">
              <FileText className="h-8 w-8 opacity-20" />
              <p className="text-xs font-mono">No templates yet</p>
              <Button size="sm" variant="amber" onClick={openNew}>
                <Plus className="h-3.5 w-3.5 mr-1.5" />
                Create first template
              </Button>
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  )
}
