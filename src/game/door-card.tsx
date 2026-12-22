import type { ReactNode } from 'react'

/** The page outside the house: sign-in, and choosing where to live. */
export function DoorCard({
  title,
  children,
}: {
  title: string
  children: ReactNode
}) {
  return (
    <main className="grid min-h-dvh place-items-center bg-room p-4">
      <section className="grid w-full max-w-md gap-6 rounded-2xl bg-card p-6 text-card-foreground sm:p-8">
        <h1 className="text-3xl font-semibold tracking-tight text-balance">
          {title}
        </h1>
        {children}
      </section>
    </main>
  )
}
