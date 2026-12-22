import { ConvexAuthProvider } from '@convex-dev/auth/react'
import {
  AuthLoading,
  Authenticated,
  ConvexReactClient,
  Unauthenticated,
  useQuery,
} from 'convex/react'
import { useState } from 'react'
import { api } from '../../convex/_generated/api'
import { GameScreen } from './game-screen'
import { Lobby } from './lobby'
import { SignIn } from './sign-in'
import { Splash } from './splash'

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
      <AuthLoading>
        <Splash />
      </AuthLoading>
      <Unauthenticated>
        <SignIn />
      </Unauthenticated>
      <Authenticated>
        <Home />
      </Authenticated>
    </ConvexAuthProvider>
  )
}

function Home() {
  const me = useQuery(api.users.me)
  const house = useQuery(api.households.current)
  if (me === undefined || house === undefined) return <Splash />
  if (me === null || house === null) return <Lobby />
  return <GameScreen me={me} house={house} />
}
