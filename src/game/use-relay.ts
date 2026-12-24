import { useAuthToken } from '@convex-dev/auth/react'
import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'
import { openRelay } from './relay'
import { RELAY_PATH } from './relay-words'
import type { Step } from './steps'

const relayUrl = (): string | undefined =>
  import.meta.env.VITE_RELAY_URL ??
  (import.meta.env.PROD
    ? `${location.origin.replace(/^http/, 'ws')}${RELAY_PATH}`
    : undefined)

export function useRelay(
  householdId: string | undefined,
  hear: RefObject<((step: Step) => void) | null>,
) {
  const token = useRef<string | null>(null)
  token.current = useAuthToken()
  const relay = useRef<ReturnType<typeof openRelay> | null>(null)
  useEffect(() => {
    const url = relayUrl()
    if (!householdId || !url) return
    const mine = openRelay(url, {
      token: () => token.current,
      onStep: (step) => hear.current?.(step),
    })
    relay.current = mine
    return () => {
      mine.close()
      relay.current = null
    }
  }, [householdId, hear])
  return relay
}
