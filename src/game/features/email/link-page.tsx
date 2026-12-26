import { ConvexAuthProvider } from '@convex-dev/auth/react'
import { ConvexReactClient } from 'convex/react'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { api } from '../../../../convex/_generated/api'
import { Card } from '../../ui/entry'
import { Paws } from '../../ui/paws'

export function LinkPage({ children }: { children: ReactNode }) {
  const [client] = useState(
    () => new ConvexReactClient(import.meta.env.VITE_CONVEX_URL),
  )
  return (
    <ConvexAuthProvider
      client={client}
      api={{
        refreshSession: api.auth.refreshSession,
        signOut: api.auth.signOut,
        isAuthenticated: api.auth.isAuthenticated,
      }}
    >
      <main className="fixed inset-0 bg-background">{children}</main>
    </ConvexAuthProvider>
  )
}

export function Outcome({
  title,
  about,
  href = '/',
}: {
  title: string
  about: string
  href?: string
}) {
  return (
    <Card title={title} about={about}>
      <a href={href} className="font-semibold underline underline-offset-4">
        Open the game
      </a>
    </Card>
  )
}

export function OneMoment() {
  return (
    <Card title="One moment">
      <Paws className="size-auto h-6 justify-self-start" />
    </Card>
  )
}
