import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex items-center justify-center whitespace-nowrap font-semibold tracking-wide transition-all duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)] disabled:pointer-events-none disabled:opacity-40 uppercase text-xs',
  {
    variants: {
      variant: {
        default:
          'bg-phosphor-700 text-ink-primary border border-phosphor-600 hover:bg-phosphor-600 hover:border-phosphor-500 hover:shadow-amber-glow-sm active:bg-phosphor-800',
        destructive:
          'bg-danger text-white border border-danger-bright hover:bg-danger-bright hover:shadow-danger-glow active:opacity-90',
        outline:
          'border border-surface-border-bright bg-transparent text-ink-secondary hover:border-[var(--accent)] hover:text-ink-primary',
        ghost:
          'border border-transparent bg-transparent text-ink-secondary hover:bg-surface-card hover:text-ink-primary hover:border-surface-border',
        'ghost-danger':
          'border border-transparent bg-transparent text-danger hover:bg-danger/10 hover:border-danger/30',
        success:
          'bg-success text-white border border-success-bright hover:bg-success-bright active:opacity-90',
        amber:
          'bg-transparent text-[var(--accent-bright)] border border-[var(--border-accent)] hover:bg-[var(--accent-dim)] hover:shadow-amber-glow-sm',
      },
      size: {
        default: 'h-8 px-4 py-1.5',
        sm:      'h-6 px-3 py-1 text-[10px]',
        lg:      'h-10 px-6 py-2 text-sm',
        icon:    'h-8 w-8 p-0',
        'icon-sm': 'h-6 w-6 p-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button'
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = 'Button'

export { Button, buttonVariants }
