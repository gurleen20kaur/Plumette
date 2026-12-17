import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { Slot } from 'radix-ui'

import { cn } from '@/lib/utils'

/*
 * Plumette buttons (Design/DESIGN.md §2, "Shape, shadow, spacing").
 * They look like keys on a typewriter: a hard shadow under them, and on
 * click (active) they drop by the shadow's height and lose the shadow.
 */
const buttonVariants = cva(
  [
    // Shape and type: 10px radius, 1.5px border, 15px bold
    'inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border-[1.5px]',
    'text-[15px] font-bold whitespace-nowrap select-none transition-[transform,box-shadow]',
    // Keyboard focus: oxblood ring, never on mouse click
    'outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
    // Pressed key: drop 3px, shadow disappears
    'active:translate-y-[3px] active:shadow-none',
    // Disabled (DESIGN.md: tan bg, muted text, faint border, no shadow)
    'disabled:cursor-not-allowed disabled:border-plumette-ink/30 disabled:bg-plumette-disabled',
    'disabled:text-plumette-muted disabled:shadow-none disabled:active:translate-y-0',
    // Lucide icons inside a button
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  ],
  {
    variants: {
      variant: {
        primary:
          'border-plumette-oxblood bg-plumette-oxblood text-plumette-button-text shadow-press',
        secondary:
          'border-plumette-ink bg-plumette-raised text-plumette-ink shadow-press-secondary',
        destructive:
          'border-plumette-destructive bg-plumette-destructive text-plumette-button-text shadow-press-destructive',
        // For icon-only buttons (trash, close): no box until hovered
        ghost:
          'border-transparent text-plumette-ink hover:bg-plumette-ink/5 active:translate-y-0',
      },
      size: {
        default: 'h-11 px-5', // 44px: also the minimum tap target
        icon: 'size-11', // square 44px, needs an aria-label
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'default',
    },
  },
)

function Button({
  className,
  variant = 'primary',
  size = 'default',
  asChild = false,
  ...props
}: React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : 'button'

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
