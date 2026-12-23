import { cn } from 'cn'
import type { ReactNode } from 'react'

/** Drawn as the key itself, so that it also shows on a button. */
export function Key({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <kbd
      aria-hidden="true"
      className={cn(
        'grid h-6.5 min-w-6.5 shrink-0 place-items-center rounded-md bg-white px-1.5 font-sans text-sm font-bold text-foreground shadow-[0_0_0_2px_var(--foreground),0_2px_0_2px_var(--foreground)]',
        className,
      )}
    >
      {children}
    </kbd>
  )
}
