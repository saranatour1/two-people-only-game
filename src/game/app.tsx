import { ConvexAuthProvider } from '@convex-dev/auth/react'
import { useState } from 'react'
import { authApi } from '~/lib/api'
import { makeClient } from './client'
import { CurrentProvider } from './current-provider'
import { Game } from './game'

export function App() {
  const [client] = useState(() => makeClient(import.meta.env.VITE_CONVEX_URL))
  return (
    <ConvexAuthProvider
      client={client}
      api={{
        refreshSession: authApi.refreshSession,
        signOut: authApi.signOut,
        isAuthenticated: authApi.isAuthenticated,
      }}
    >
      <CurrentProvider>
        <div className="swipes-bar-away">
          <div className="h-dvh sideways:fixed sideways:inset-x-0 sideways:top-0">
            <div className="inside-notches h-full overflow-hidden bg-[#232625]">
              <Game />
            </div>
          </div>
        </div>
      </CurrentProvider>
    </ConvexAuthProvider>
  )
}
