import { useConvexAuth, useQuery } from 'convex/react'
import type { OptimisticLocalStore } from 'convex/browser'
import { useEffect } from 'react'
import { api } from '../../convex/_generated/api'
import { serverNow } from './clock'
import { keepSame } from './keep-same'
import { read, write } from './memory'
import type { Current } from './memory'
import { runningVersion } from './new-version'
import { drawPet } from './pet-drawn'

const LAST_SEEN_KEY = 'last-seen'
/**
 * Not a time or a number of its own: that would give every file of the game a
 * new name with every update, and browsers would download all of them again.
 */
const BUILD_OF_PAGE = runningVersion ?? import.meta.env.VITE_BUILD
const settled = keepSame<Current>()
/** From the last visit, and then whatever was shown last. */
let lastSeen: Current | undefined
let hasLooked = false
function remember() {
  if (hasLooked) return lastSeen
  hasLooked = true
  lastSeen = read(
    BUILD_OF_PAGE,
    localStorage.getItem(LAST_SEEN_KEY),
    serverNow(),
  )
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
      localStorage.removeItem(LAST_SEEN_KEY)
    } else if (isLive && current) {
      lastSeen = current
      try {
        localStorage.setItem(LAST_SEEN_KEY, write(BUILD_OF_PAGE, current)!)
      } catch {
        // A full or forbidden storage only makes the next visit slower.
      }
    }
  }, [current, isLive, isOver])
  const pet = current?.house?.look
  useEffect(() => {
    if (isOver) drawPet(null)
    else if (pet) drawPet(pet)
  }, [pet, isOver])
}

/**
 * For `withOptimisticUpdate`: shows what a click changes before the server has
 * heard of it. If the server says no, it is undone. Only for what cannot turn
 * out differently, so never for money, food or luck.
 */
export function showAtOnce(
  store: OptimisticLocalStore,
  change: (now: Current) => Partial<Current>,
) {
  const now = store.getQuery(api.game.current, {})
  if (now) store.setQuery(api.game.current, {}, { ...now, ...change(now) })
}

type Views = NonNullable<Current['views']>
/** The same for what one feature shows. */
export const showInView = <Name extends keyof Views>(
  store: OptimisticLocalStore,
  name: Name,
  change: (view: NonNullable<Views[Name]>) => Views[Name],
) =>
  showAtOnce(store, ({ views }) => {
    const view = views?.[name]
    return views && view ? { views: { ...views, [name]: change(view) } } : {}
  })
