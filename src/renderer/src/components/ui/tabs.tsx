import * as React from 'react'
import * as TabsPrimitive from '@radix-ui/react-tabs'
import { cn } from '@/lib/utils'

const Tabs = TabsPrimitive.Root

const TabsList = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.List
    ref={ref}
    className={cn(
      'flex items-end gap-0 border-b border-surface-border bg-surface-base px-1 pt-2',
      className
    )}
    {...props}
  />
))
TabsList.displayName = TabsPrimitive.List.displayName

const TabsTrigger = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Trigger
    ref={ref}
    className={cn(
      'relative px-4 py-2 text-[11px] font-semibold uppercase tracking-widest',
      'text-ink-muted transition-all duration-150',
      'hover:text-ink-secondary',
      'focus-visible:outline-none',
      'data-[state=active]:text-[var(--accent-bright)]',
      // Active bottom border
      'after:absolute after:bottom-0 after:left-0 after:right-0 after:h-px',
      'after:bg-transparent after:transition-all',
      'data-[state=active]:after:bg-[var(--accent)]',
      // Active background
      'data-[state=active]:bg-gradient-to-b data-[state=active]:from-surface-card data-[state=active]:to-surface-base',
      className
    )}
    {...props}
  />
))
TabsTrigger.displayName = TabsPrimitive.Trigger.displayName

const TabsContent = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Content
    ref={ref}
    className={cn(
      'focus-visible:outline-none',
      'data-[state=active]:animate-[fade-in_0.15s_ease-out]',
      className
    )}
    {...props}
  />
))
TabsContent.displayName = TabsPrimitive.Content.displayName

export { Tabs, TabsList, TabsTrigger, TabsContent }
