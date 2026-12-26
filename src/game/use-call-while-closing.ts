import { useAuthToken } from '@convex-dev/auth/react'
import { useConvex } from 'convex/react'
import { getFunctionName } from 'convex/server'
import type { FunctionArgs, FunctionReference } from 'convex/server'
import { useCallback, useRef } from 'react'

export function useCallWhileClosing() {
  const convex = useConvex()
  const token = useRef<string | null>(null)
  token.current = useAuthToken()
  return useCallback(
    async <Mutation extends FunctionReference<'mutation'>>(
      mutation: Mutation,
      args: FunctionArgs<Mutation>,
    ) => {
      await fetch(`${convex.url}/api/mutation`, {
        method: 'POST',
        keepalive: true,
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${token.current}`,
        },
        body: JSON.stringify({
          path: getFunctionName(mutation),
          args,
          format: 'json',
        }),
      }).catch(() => undefined)
    },
    [convex],
  )
}
