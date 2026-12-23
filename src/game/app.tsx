import { ConvexAuthProvider } from '@convex-dev/auth/react'
import { ConvexReactClient } from 'convex/react'
import { useState } from 'react'
import { api } from '../../convex/_generated/api'
import { Game } from './game'

export function App() {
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
      <Game />
    </ConvexAuthProvider>
  )
}
