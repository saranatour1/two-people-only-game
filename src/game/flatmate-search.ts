import type { ConvexReactClient } from 'convex/react'
import { useSyncExternalStore } from 'react'
import type { Renamed } from '../../convex/lib/names'
import { track } from './databuddy'
import { greet } from './sound'
import type { useCallWhileClosing } from './use-call-while-closing'
import { api } from '~/lib/api'

const SEARCH_AGAIN_MS = 30_000
const GONE_WHEN_HIDDEN_MS = 5 * 60_000

type Search = {
  convex: ConvexReactClient
  callWhileClosing: ReturnType<typeof useCallWhileClosing>
  onRenamed: (names: Renamed) => void
}

let end: (() => void) | null = null
let isAlone = false
const listeners = new Set<() => void>()

function setAlone(value: boolean) {
  isAlone = value
  for (const listener of listeners) listener()
}

export function startSearch({ convex, callWhileClosing, onRenamed }: Search) {
  end?.()
  setAlone(false)
  const events = new AbortController()
  const { signal } = events
  let isAsking = false
  let seenAt = Date.now()

  const ask = async () => {
    if (isAsking) return
    isAsking = true
    try {
      onRenamed(await convex.mutation(api.flatmates.search, {}))
      if (!signal.aborted) setAlone(true)
    } catch (error) {
      console.error(error)
    } finally {
      isAsking = false
    }
  }
  const askWhenSeen = () => {
    seenAt = Date.now()
    if (!document.hidden) void ask()
  }
  const askAgain = () => {
    if (!document.hidden || Date.now() < seenAt + GONE_WHEN_HIDDEN_MS)
      void ask()
  }

  const timer = setInterval(askAgain, SEARCH_AGAIN_MS)
  document.addEventListener('visibilitychange', askWhenSeen, { signal })
  window.addEventListener('pageshow', askWhenSeen, { signal })
  window.addEventListener(
    'pagehide',
    () => void callWhileClosing(api.flatmates.stop, {}),
    { signal },
  )
  const current = convex.watchQuery(api.game.home, {})
  const unwatch = current.onUpdate(() => {
    const now = current.localQueryResult()
    if (now === undefined || (now && !now.house)) return
    end?.()
    if (now) {
      greet()
      track('flat_joined', { via: 'search' })
    }
  })
  end = () => {
    end = null
    events.abort()
    clearInterval(timer)
    unwatch()
  }
  void ask()
}

export function stopSearch(convex: ConvexReactClient) {
  end?.()
  convex.mutation(api.flatmates.stop, {}).catch(() => undefined)
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useIsAlone = () =>
  useSyncExternalStore(
    subscribe,
    () => isAlone,
    () => false,
  )
