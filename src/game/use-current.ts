import { useConvexAuth, useQuery } from 'convex/react'
import { useEffect } from 'react'
import { api } from '../../convex/_generated/api'
import { serverNow } from './clock'
import { keepSame } from './keep-same'
import { read, write } from './memory'
import type { Current } from './memory'

const LAST_SEEN = 'last-seen'
const BUILD = import.meta.env.VITE_BUILD
const settled = keepSame<Current>()
/** From the last visit, and then whatever was shown last. */
let lastSeen: Current | undefined
let hasLooked = false
function remember() {
  if (hasLooked) return lastSeen
  hasLooked = true
  lastSeen = read(BUILD, localStorage.getItem(LAST_SEEN), serverNow())
  return lastSeen
}

/**
 * You and your flat. Until the server has answered, this is what you saw last
 * time, so that the game opens at once. That may be old: look at it, but do
 * nothing with it before `isLive`. Undefined while nothing is known.
 */
export function useCurrent(): {
  current: Current | null | undefined
  isLive: boolean
} {
  const { isLoading, isAuthenticated } = useConvexAuth()
  const live = useQuery(api.game.current, isAuthenticated ? {} : 'skip')
  if (live !== undefined)
    return { current: live && settled(live), isLive: true }
  const isComing = isLoading || isAuthenticated
  return { current: isComing ? remember() : undefined, isLive: false }
}

/** Keeps what you see for the next visit, until you sign out. For one place only. */
export function useMemory({ current, isLive }: ReturnType<typeof useCurrent>) {
  const { isLoading, isAuthenticated } = useConvexAuth()
  const isOver = (!isLoading && !isAuthenticated) || (isLive && !current?.house)
  useEffect(() => {
    if (isOver) {
      lastSeen = undefined
      localStorage.removeItem(LAST_SEEN)
    } else if (isLive && current) {
      lastSeen = current
      try {
        localStorage.setItem(LAST_SEEN, write(BUILD, current)!)
      } catch {
        // A full or forbidden storage only makes the next visit slower.
      }
    }
  }, [current, isLive, isOver])
}
