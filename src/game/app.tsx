import { ConvexAuthProvider } from '@convex-dev/auth/react'
import { useState } from 'react'
import { api } from '../../convex/_generated/api'
import { makeClient } from './client'
import { CurrentProvider } from './current-provider'
import { Game } from './game'

export function App() {
  const [client] = useState(() => makeClient(import.meta.env.VITE_CONVEX_URL))
  return (
    <ConvexAuthProvider
      client={client}
      api={{
        refreshSession: api.auth.refreshSession,
        signOut: api.auth.signOut,
        isAuthenticated: api.auth.isAuthenticated,
      }}
    >
      <CurrentProvider>
        <Game />
      </CurrentProvider>
    </ConvexAuthProvider>
  )
}
