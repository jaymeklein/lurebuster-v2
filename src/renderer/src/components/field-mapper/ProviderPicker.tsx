import * as React from 'react'
import * as SelectPrimitive from '@radix-ui/react-select'
import { Check, ChevronDown, ChevronUp } from 'lucide-react'
import { cn } from '@/lib/utils'

const CATALOG: Array<{ placeholder: string; label: string; category: string }> = [
  { placeholder: '{{PERSON_first_name}}',         label: 'First Name',      category: 'Person' },
  { placeholder: '{{PERSON_last_name}}',           label: 'Last Name',       category: 'Person' },
  { placeholder: '{{PERSON_full_name}}',           label: 'Full Name',       category: 'Person' },
  { placeholder: '{{PERSON_cpf}}',                 label: 'CPF',             category: 'Person' },
  { placeholder: '{{INTERNET_email}}',             label: 'Email',           category: 'Internet' },
  { placeholder: '{{INTERNET_password}}',          label: 'Password',        category: 'Internet' },
  { placeholder: '{{INTERNET_user_name}}',         label: 'Username',        category: 'Internet' },
  { placeholder: '{{INTERNET_url}}',               label: 'URL',             category: 'Internet' },
  { placeholder: '{{PHONE_number}}',               label: 'Phone Number',    category: 'Contact' },
  { placeholder: '{{LOCATION_street_address}}',    label: 'Street Address',  category: 'Location' },
  { placeholder: '{{LOCATION_city}}',              label: 'City',            category: 'Location' },
  { placeholder: '{{LOCATION_state}}',             label: 'State / Region',  category: 'Location' },
  { placeholder: '{{LOCATION_zip_code}}',          label: 'Zip / CEP',       category: 'Location' },
  { placeholder: '{{LOCATION_country}}',           label: 'Country',         category: 'Location' },
  { placeholder: '{{FINANCE_credit_card_number}}', label: 'Credit Card No.', category: 'Finance' },
  { placeholder: '{{FINANCE_account_number}}',     label: 'Account Number',  category: 'Finance' },
  { placeholder: '{{FINANCE_routing_number}}',     label: 'Routing Number',  category: 'Finance' },
  { placeholder: '{{FINANCE_iban}}',               label: 'IBAN',            category: 'Finance' },
  { placeholder: '{{FINANCE_amount}}',             label: 'Amount',          category: 'Finance' },
  { placeholder: '{{FINANCE_pin}}',                label: 'PIN',             category: 'Finance' },
  { placeholder: '{{DATE_birth_date}}',            label: 'Date of Birth',   category: 'Date' },
  { placeholder: '{{LOREM_sentence}}',             label: 'Lorem Sentence',  category: 'Other' },
]

const CATEGORIES = ['Person', 'Internet', 'Contact', 'Location', 'Finance', 'Date', 'Other']

function getLabel(placeholder: string) {
  return CATALOG.find(c => c.placeholder === placeholder)?.label ?? placeholder
}

const ITEM_CLS = cn(
  'relative flex w-full cursor-default select-none items-center py-1.5 pl-7 pr-3',
  'font-mono text-xs text-ink-secondary outline-none',
  'hover:bg-surface-raised hover:text-ink-primary',
  'focus:bg-surface-raised focus:text-ink-primary',
  'data-[disabled]:opacity-40 data-[disabled]:pointer-events-none',
  'data-[highlighted]:bg-[var(--accent-dim)] data-[highlighted]:text-[var(--accent-bright)]',
)

function Item({ value, children, badge, bright }: {
  value: string
  children: React.ReactNode
  badge?: React.ReactNode
  bright?: boolean
}) {
  return (
    <SelectPrimitive.Item value={value} className={cn(ITEM_CLS, bright && 'text-ink-primary')}>
      <span className="absolute left-2 flex h-3.5 w-3.5 items-center justify-center">
        <SelectPrimitive.ItemIndicator>
          <Check className="h-3 w-3 text-[var(--accent)]" />
        </SelectPrimitive.ItemIndicator>
      </span>
      <SelectPrimitive.ItemText>{children as string}</SelectPrimitive.ItemText>
      {badge && <span className="ml-auto pl-2 shrink-0">{badge}</span>}
    </SelectPrimitive.Item>
  )
}

const AiBadge = () => (
  <span className="text-[9px] font-bold text-[var(--accent)] opacity-80">✦</span>
)

export interface FieldRef {
  name: string
  label: string
  placeholder: string
}

interface Props {
  value: string
  alternatives: string[]
  fieldType?: string
  isConfirmation?: boolean
  sameAsFields?: FieldRef[]
  onChange: (v: string) => void
}

const TRIGGER_CLS =
  'flex h-7 w-full items-center justify-between bg-surface-panel border border-surface-border px-3 py-1 font-mono text-[11px] text-ink-primary transition-colors hover:border-surface-border-bright focus:outline-none focus:border-[var(--accent)] [&>span]:line-clamp-1'

const CONTENT_CLS =
  'relative z-50 min-w-[8rem] max-h-80 overflow-hidden bg-surface-card border border-surface-border-bright shadow-[0_4px_24px_rgba(0,0,0,0.6)] data-[state=open]:animate-[fade-in_0.1s_ease-out] data-[side=bottom]:translate-y-1 data-[side=top]:-translate-y-1'

const LABEL_CLS =
  'py-1.5 pl-7 pr-3 text-[10px] font-semibold uppercase tracking-widest text-ink-muted'

const SEP_CLS = '-mx-1 my-1 h-px bg-surface-border'

export function ProviderPicker({
  value, alternatives, fieldType, isConfirmation, sameAsFields = [], onChange,
}: Props) {
  const altSet = new Set(alternatives)
  const isCheckbox = fieldType === 'checkbox'

  function handleChange(v: string) {
    if (v.startsWith('__copyFrom__:')) {
      const fieldName = v.slice(13)
      const ref = sameAsFields.find(f => f.name === fieldName)
      if (ref) { onChange(ref.placeholder); return }
    }
    onChange(v)
  }

  const iconDown = <ChevronDown className="h-3 w-3 text-ink-muted shrink-0" />

  if (isCheckbox) {
    return (
      <SelectPrimitive.Root value={value} onValueChange={handleChange}>
        <SelectPrimitive.Trigger className={TRIGGER_CLS}>
          <SelectPrimitive.Value placeholder="select…" />
          <SelectPrimitive.Icon asChild>{iconDown}</SelectPrimitive.Icon>
        </SelectPrimitive.Trigger>
        <SelectPrimitive.Portal>
          <SelectPrimitive.Content className={CONTENT_CLS} position="popper">
            <SelectPrimitive.Viewport className="p-1 w-full min-w-[var(--radix-select-trigger-width)]">
              <SelectPrimitive.Group>
                <SelectPrimitive.Label className={LABEL_CLS}>Boolean</SelectPrimitive.Label>
                <Item value="true">true</Item>
                <Item value="false">false</Item>
              </SelectPrimitive.Group>
            </SelectPrimitive.Viewport>
          </SelectPrimitive.Content>
        </SelectPrimitive.Portal>
      </SelectPrimitive.Root>
    )
  }

  return (
    <SelectPrimitive.Root value={value} onValueChange={handleChange}>
      <SelectPrimitive.Trigger className={TRIGGER_CLS}>
        <SelectPrimitive.Value placeholder="select…" />
        <SelectPrimitive.Icon asChild>{iconDown}</SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content className={CONTENT_CLS} position="popper">
          <SelectPrimitive.ScrollUpButton className="flex cursor-default items-center justify-center py-1 text-ink-muted">
            <ChevronUp className="h-3 w-3" />
          </SelectPrimitive.ScrollUpButton>
          <SelectPrimitive.Viewport className="p-1 w-full min-w-[var(--radix-select-trigger-width)]">

            {/* AI Suggestions at top */}
            {alternatives.length > 0 && (
              <>
                <SelectPrimitive.Group>
                  <SelectPrimitive.Label className={cn(LABEL_CLS, 'text-[var(--accent)]')}>
                    ✦ AI Suggestions
                  </SelectPrimitive.Label>
                  {alternatives.map((alt) => (
                    <Item key={alt} value={alt} bright badge={<AiBadge />}>
                      {getLabel(alt)}
                    </Item>
                  ))}
                </SelectPrimitive.Group>
                <SelectPrimitive.Separator className={SEP_CLS} />
              </>
            )}

            {/* Copy From — shown for confirmation fields */}
            {isConfirmation && sameAsFields.length > 0 && (
              <>
                <SelectPrimitive.Group>
                  <SelectPrimitive.Label className={LABEL_CLS}>Copy From</SelectPrimitive.Label>
                  {sameAsFields.map((f) => (
                    <Item key={f.name} value={`__copyFrom__:${f.name}`}>
                      {`↩ ${f.label || f.name}`}
                    </Item>
                  ))}
                </SelectPrimitive.Group>
                <SelectPrimitive.Separator className={SEP_CLS} />
              </>
            )}

            {/* Full catalog grouped by category */}
            {CATEGORIES.map((cat, ci) => {
              const items = CATALOG.filter(c => c.category === cat)
              if (items.length === 0) return null
              return (
                <React.Fragment key={cat}>
                  {ci > 0 && <SelectPrimitive.Separator className={cn(SEP_CLS, 'opacity-50')} />}
                  <SelectPrimitive.Group>
                    <SelectPrimitive.Label className={LABEL_CLS}>{cat}</SelectPrimitive.Label>
                    {items.map(({ placeholder, label }) => (
                      <Item
                        key={placeholder}
                        value={placeholder}
                        bright={altSet.has(placeholder)}
                        badge={altSet.has(placeholder) ? <AiBadge /> : undefined}
                      >
                        {label}
                      </Item>
                    ))}
                  </SelectPrimitive.Group>
                </React.Fragment>
              )
            })}

          </SelectPrimitive.Viewport>
          <SelectPrimitive.ScrollDownButton className="flex cursor-default items-center justify-center py-1 text-ink-muted">
            <ChevronDown className="h-3 w-3" />
          </SelectPrimitive.ScrollDownButton>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  )
}
