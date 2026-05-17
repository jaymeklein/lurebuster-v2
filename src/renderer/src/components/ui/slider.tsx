import * as React from 'react'
import * as SliderPrimitive from '@radix-ui/react-slider'
import { cn } from '@/lib/utils'

const Slider = React.forwardRef<
  React.ElementRef<typeof SliderPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof SliderPrimitive.Root>
>(({ className, ...props }, ref) => (
  <SliderPrimitive.Root
    ref={ref}
    className={cn('relative flex w-full touch-none select-none items-center h-5', className)}
    {...props}
  >
    <SliderPrimitive.Track className="relative h-0.5 w-full grow overflow-hidden bg-surface-border-bright">
      <SliderPrimitive.Range className="absolute h-full bg-phosphor-600" />
    </SliderPrimitive.Track>
    <SliderPrimitive.Thumb
      className={cn(
        'block h-3 w-3 border border-phosphor-500 bg-surface-base',
        'ring-offset-surface-base transition-all',
        'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)]',
        'hover:border-phosphor-400 hover:shadow-amber-glow-sm',
        'disabled:pointer-events-none disabled:opacity-40'
      )}
    />
  </SliderPrimitive.Root>
))
Slider.displayName = SliderPrimitive.Root.displayName

export { Slider }
