import * as React from 'react'
import * as SwitchPrimitives from '@radix-ui/react-switch'
import { cn } from '@/lib/utils'

const Switch = React.forwardRef<
  React.ElementRef<typeof SwitchPrimitives.Root>,
  React.ComponentPropsWithoutRef<typeof SwitchPrimitives.Root>
>(({ className, ...props }, ref) => (
  <SwitchPrimitives.Root
    className={cn(
      'peer inline-flex h-4 w-8 shrink-0 cursor-pointer items-center border transition-all',
      'border-surface-border-bright bg-surface-panel',
      'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)]',
      'disabled:cursor-not-allowed disabled:opacity-40',
      'data-[state=checked]:bg-phosphor-700 data-[state=checked]:border-phosphor-500',
      className
    )}
    {...props}
    ref={ref}
  >
    <SwitchPrimitives.Thumb
      className={cn(
        'pointer-events-none block h-2.5 w-2.5 bg-ink-muted shadow-lg transition-transform',
        'data-[state=checked]:translate-x-4 data-[state=checked]:bg-phosphor-300 data-[state=unchecked]:translate-x-0.5'
      )}
    />
  </SwitchPrimitives.Root>
))
Switch.displayName = SwitchPrimitives.Root.displayName

export { Switch }
