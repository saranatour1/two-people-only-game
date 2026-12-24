import { useAuthToken } from '@convex-dev/auth/react'
import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { carried } from './carried'
import { openRelay } from './relay'
import type { Step } from './steps'

/** Cloudflare answers there, next to the page. Only a build is served by it. */
const relayUrl = (): string | undefined =>
  import.meta.env.VITE_RELAY_URL ??
  (import.meta.env.PROD
    ? `${location.origin.replace(/^http/, 'ws')}/together`
    : undefined)

/**
 * The line to your partner's browser, while you both play. `isRelayed` once they
 * are on it as well. Until then, and whenever it breaks, steps go over the server.
 */
export function useRelay(
  householdId: string | undefined,
  hear: RefObject<((step: Step) => void) | null>,
) {
  const token = useRef<string | null>(null)
  token.current = useAuthToken()
  const relay = useRef<ReturnType<typeof openRelay> | null>(null)
  const [isRelayed, setIsRelayed] = useState(false)
  useEffect(() => {
    const url = relayUrl()
    if (!householdId || !url) return
    const mine = openRelay(url, {
      token: () => token.current,
      onUp: (isUp) => {
        carried.isRelayed = isUp
        setIsRelayed(isUp)
      },
      onStep: (step) => hear.current?.(step),
    })
    relay.current = mine
    return () => {
      mine.close()
      relay.current = null
    }
  }, [householdId, hear])
  return { relay, isRelayed }
}
