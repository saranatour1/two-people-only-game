import { cn } from 'cn'
import type { ReactNode } from 'react'

export function Key({
  children,
  light = false,
}: {
  children: ReactNode
  /** On a dark button. */
  light?: boolean
}) {
  return (
    <kbd
      aria-hidden="true"
      className={cn(
        'grid h-7 min-w-7 shrink-0 place-items-center rounded-lg px-1.5 font-sans text-sm font-semibold',
        light ? 'bg-card text-foreground' : 'bg-foreground text-background',
      )}
    >
      {children}
    </kbd>
  )
}
