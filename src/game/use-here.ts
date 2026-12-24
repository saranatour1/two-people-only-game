import { useAuthToken } from '@convex-dev/auth/react'
import { useConvex, useMutation } from 'convex/react'
import { getFunctionName } from 'convex/server'
import { useEffect, useRef } from 'react'
import { api } from '../../convex/_generated/api'
import { setServerTime } from './clock'

/** How long the server waits for the next word. As in convex/presence.ts. */
const SERVER_WAITS_OPEN_MS = 10 * 60_000
const SERVER_WAITS_HIDDEN_MS = 5.5 * 60_000
/** It hears from you again when less than this is left. */
const CHECK_IN_WHEN_LEFT_MS = 2 * 60_000
/** Costs nothing: only looks at the clock, which goes on while a laptop sleeps. */
const LOOK_EVERY_MS = 15_000
/** For the server's time, when the answer took too long to tell it. */
const SERVER_TIME_TRIES = 4
/** Other tabs with the game hear about a closed one a moment after the server. */
const OTHER_TABS_REACT_AFTER_MS = 2_000

let goodbye: (() => Promise<unknown>) | null = null
/**
 * Tells the server that you are off. Wait for it before you sign out, because
 * after that the server does not know who says so.
 */
export const sayGoodbye = async () => {
  await goodbye?.()
}

/**
 * Tells the server that you are still playing, as seldom as possible: every eight
 * minutes, and once when you close the page or look at another one.
 */
export function useHere(householdId: string | undefined, isOnline: boolean) {
  const convex = useConvex()
  const checkIn = useMutation(api.presence.checkIn)
  const token = useRef<string | null>(null)
  token.current = useAuthToken()
  const again = useRef<(() => void) | null>(null)

  useEffect(() => {
    if (!householdId) return
    /** Until when the server counts you as here. */
    let until = 0
    let hasSaid = false
    let knowsTime = false
    let tries = 0
    const hello = () => {
      const askedAt = Date.now()
      hasSaid = true
      tries++
      until = askedAt + SERVER_WAITS_OPEN_MS
      checkIn({ tab: 'open' })
        .then((time) => {
          if (setServerTime(time, askedAt)) knowsTime = true
        })
        // Moved out, or a bad moment.
        .catch(() => {
          until = 0
        })
    }
    const hide = () => {
      if (until < Date.now() + SERVER_WAITS_HIDDEN_MS) return
      until = Date.now() + SERVER_WAITS_HIDDEN_MS
      checkIn({ tab: 'hidden' }).catch(() => undefined)
    }
    const look = () => {
      if (document.hidden && hasSaid) hide()
      else if (
        until < Date.now() + CHECK_IN_WHEN_LEFT_MS ||
        (hasSaid && !knowsTime && tries < SERVER_TIME_TRIES)
      )
        hello()
    }
    const tabs = new BroadcastChannel('here')
    let other: ReturnType<typeof setTimeout> | undefined
    tabs.onmessage = () => {
      other = setTimeout(() => {
        hello()
        look()
      }, OTHER_TABS_REACT_AFTER_MS)
    }
    goodbye = async () => {
      if (!hasSaid) return
      hasSaid = false
      until = Infinity
      tabs.postMessage('closed')
      // The connection goes with the page, and takes along what is on its way.
      await fetch(`${convex.url}/api/mutation`, {
        method: 'POST',
        keepalive: true,
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${token.current}`,
        },
        body: JSON.stringify({
          path: getFunctionName(api.presence.checkIn),
          args: { tab: 'closed' },
          format: 'json',
        }),
      }).catch(() => undefined)
    }
    again.current = () => {
      until = 0
      look()
    }
    // Back from the browser's memory, where nothing goes on.
    const onShow = (event: PageTransitionEvent) =>
      event.persisted && again.current?.()

    look()
    const timer = setInterval(look, LOOK_EVERY_MS)
    document.addEventListener('visibilitychange', look)
    window.addEventListener('pagehide', sayGoodbye)
    window.addEventListener('pageshow', onShow)
    return () => {
      clearInterval(timer)
      clearTimeout(other)
      document.removeEventListener('visibilitychange', look)
      window.removeEventListener('pagehide', sayGoodbye)
      window.removeEventListener('pageshow', onShow)
      tabs.close()
      goodbye = again.current = null
    }
  }, [householdId, convex, checkIn])

  // The server lost you, and you are still here.
  const wasOnline = useRef(false)
  useEffect(() => {
    if (wasOnline.current && !isOnline) again.current?.()
    wasOnline.current = isOnline
  }, [isOnline])
}
