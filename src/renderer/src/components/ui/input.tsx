import * as React from 'react'
import { cn } from '@/lib/utils'

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          'flex h-8 w-full bg-surface-panel border border-surface-border px-3 py-1.5',
          'font-mono text-xs text-ink-primary placeholder:text-ink-muted',
          'transition-colors duration-150',
          'focus:outline-none focus:border-[var(--accent)] focus:shadow-amber-glow-sm',
          'hover:border-surface-border-bright',
          'disabled:opacity-40 disabled:cursor-not-allowed',
          'autofill:bg-surface-panel',
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Input.displayName = 'Input'

export { Input }
