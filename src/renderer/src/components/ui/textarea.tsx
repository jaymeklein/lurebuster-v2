import * as React from 'react'
import { cn } from '@/lib/utils'

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        className={cn(
          'flex w-full bg-surface-panel border border-surface-border px-3 py-2',
          'font-mono text-xs text-ink-primary placeholder:text-ink-muted',
          'transition-colors resize-none',
          'focus:outline-none focus:border-[var(--accent)]',
          'hover:border-surface-border-bright',
          'disabled:opacity-40 disabled:cursor-not-allowed',
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Textarea.displayName = 'Textarea'

export { Textarea }
