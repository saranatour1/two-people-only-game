import type { ReactNode } from 'react'

export function Key({ children }: { children: ReactNode }) {
  return (
    <kbd
      aria-hidden="true"
      className="grid size-7 place-items-center rounded-lg bg-foreground font-sans text-sm font-semibold text-background"
    >
      {children}
    </kbd>
  )
}
