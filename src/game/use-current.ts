import { useConvexAuth } from 'convex/react'
import type { OptimisticLocalStore } from 'convex/browser'
import { createContext, useContext, useEffect } from 'react'
import { api } from '~/lib/api'
import { serverNow, setHomeClock } from './clock'
import { keepSame } from './keep-same'
import { read, write } from './memory'
import type { Current, Views } from './memory'
import { changedPieces, joinPieces } from './pieces'
import type { Pieces } from './pieces'
import { runningVersion } from './new-version'
import { drawPet } from './pet-drawn'

export const PIECES = {
  home: api.game.home,
  pantry: api.game.pantry,
  pet: api.game.pet,
  moods: api.game.moods,
  town: api.game.town,
  hobbies: api.game.hobbies,
} as const
const PIECE_NAMES = Object.keys(PIECES) as Array<keyof Pieces>
const LAST_SEEN_KEY = 'last-seen'
const BUILD_OF_PAGE = runningVersion ?? import.meta.env.VITE_BUILD
const settled = keepSame<Current>()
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

type Known = { current: Current | null | undefined; isLive: boolean }

export function currentOf(
  live: Current | null | undefined,
  isComing: boolean,
): Known {
  const known =
    live === undefined
      ? { current: isComing ? remember() : undefined, isLive: false }
      : { current: live && settled(live), isLive: true }
  setHomeClock(known.current?.views?.clock)
  return known
}

export const CurrentContext = createContext<Known>({
  current: undefined,
  isLive: false,
})
export const useCurrent = () => useContext(CurrentContext)

export function useMemory({ current, isLive }: Known) {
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
      } catch {}
    }
  }, [current, isLive, isOver])
  const pet = current?.house?.look
  useEffect(() => {
    if (isOver) drawPet(null)
    else if (pet) drawPet(pet)
  }, [pet, isOver])
}

export function showAtOnce(
  store: OptimisticLocalStore,
  change: (now: Current) => Partial<Current>,
) {
  const pieces = Object.fromEntries(
    PIECE_NAMES.map((name) => [name, store.getQuery(PIECES[name], {})]),
  ) as Pieces
  const now = joinPieces(pieces)
  if (!now) return
  const changed = changedPieces(pieces, change(now))
  for (const name of PIECE_NAMES)
    if (changed[name])
      store.setQuery(
        PIECES[name] as typeof PIECES.pet,
        {},
        changed[name] as never,
      )
}

export const showInView = <Name extends keyof Views>(
  store: OptimisticLocalStore,
  name: Name,
  change: (view: NonNullable<Views[Name]>) => Views[Name],
) =>
  showAtOnce(store, ({ views }) => {
    const view = views?.[name]
    return views && view ? { views: { ...views, [name]: change(view) } } : {}
  })
