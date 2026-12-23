import { cn } from 'cn'
import type { ReactNode } from 'react'

/** A button inside one of the bars at the bottom. */
export function BarButton({
  strong = false,
  onClick,
  children,
}: {
  /** The thing to do, and not the way out. */
  strong?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex h-11 shrink-0 items-center gap-2.5 rounded-xl press pr-3.5 pl-3 text-[0.9375rem] font-semibold whitespace-nowrap max-sm:[&_kbd]:hidden focus-visible:outline-3 focus-visible:outline-offset-5 focus-visible:outline-ring',
        strong ? 'bg-accent' : 'bg-white',
      )}
    >
      {children}
    </button>
  )
}
