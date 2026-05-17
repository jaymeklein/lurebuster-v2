import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider transition-colors',
  {
    variants: {
      variant: {
        default:     'border-[var(--border-accent)] bg-[var(--accent-dim)] text-[var(--accent-bright)]',
        outline:     'border-surface-border-bright bg-transparent text-ink-secondary',
        success:     'border-success/40 bg-success/10 text-success-bright',
        destructive: 'border-danger/40 bg-danger/10 text-danger-bright',
        warning:     'border-warn/40 bg-warn/10 text-warn-bright',
        muted:       'border-transparent bg-surface-card text-ink-muted',
      },
    },
    defaultVariants: { variant: 'default' },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />
}

export { Badge, badgeVariants }
