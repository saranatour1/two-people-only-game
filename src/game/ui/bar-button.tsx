import type { ReactNode } from 'react'

/** A button inside one of the bars at the bottom. */
export function BarButton({
  onClick,
  children,
}: {
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-11 shrink-0 items-center gap-2.5 rounded-xl bg-muted pr-3.5 pl-2.5 text-[0.9375rem] font-semibold whitespace-nowrap hover:bg-border focus-visible:outline-3 focus-visible:outline-ring"
    >
      {children}
    </button>
  )
}
