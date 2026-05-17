import { ProviderPicker } from './ProviderPicker'
import type { FieldMapping } from '@shared/types/field.types'

const CONFIRM_RE = /confirm|verify|repeat|retype|re_|_again|_2$|_check/i

interface Props {
  mapping: FieldMapping
  allMappings: FieldMapping[]
  onOverride: (fieldName: string, placeholder: string) => void
}

export function FieldRow({ mapping, allMappings, onOverride }: Props) {
  const pct = Math.round(mapping.confidence * 100)
  const confColor =
    pct >= 80 ? 'text-success-bright' :
    pct >= 50 ? 'text-warn-bright' :
                'text-danger-bright'
  const confBg =
    pct >= 80 ? 'bg-success/10 border-success/25' :
    pct >= 50 ? 'bg-warn/10 border-warn/25' :
                'bg-danger/10 border-danger/25'

  const fieldId = mapping.field.id ?? ''
  const isConfirmation = CONFIRM_RE.test(mapping.field.name) || CONFIRM_RE.test(fieldId)

  const sameAsFields = isConfirmation
    ? allMappings
        .filter(m => m.field.name !== mapping.field.name)
        .map(m => ({
          name: m.field.name,
          label: m.field.label ?? m.field.name,
          placeholder: m.placeholder,
        }))
    : []

  return (
    <div className="flex items-center gap-3 border border-surface-border bg-surface-panel px-3 py-2 hover:border-surface-border-bright transition-colors">
      <div className="w-40 shrink-0">
        <p className="text-xs font-semibold text-ink-primary truncate">
          {mapping.field.label ?? mapping.field.name}
        </p>
        <p className="text-[10px] font-mono text-ink-muted mt-0.5">
          {mapping.field.type}
          {mapping.field.required && <span className="text-[var(--accent)] ml-1">*</span>}
          {mapping.field.name !== (mapping.field.label ?? mapping.field.name) && (
            <span className="ml-1 text-ink-dim">#{mapping.field.name}</span>
          )}
        </p>
      </div>

      <div className="flex-1">
        <ProviderPicker
          value={mapping.placeholder}
          alternatives={mapping.alternatives.map((a) => a.placeholder)}
          fieldType={mapping.field.type}
          isConfirmation={isConfirmation}
          sameAsFields={sameAsFields}
          onChange={(v) => onOverride(mapping.field.name, v)}
        />
      </div>

      <div className={`shrink-0 border px-1.5 py-0.5 ${confBg}`}>
        <span className={`text-[10px] font-mono ${confColor}`}>{pct}%</span>
      </div>
    </div>
  )
}
