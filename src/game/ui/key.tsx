import type { ReactNode } from 'react'

export function Key({ children }: { children: ReactNode }) {
  return (
    <kbd
      aria-hidden="true"
      className="grid h-7 min-w-7 place-items-center px-1.5 rounded-lg bg-foreground font-sans text-sm font-semibold text-background"
    >
      {children}
    </kbd>
  )
}
