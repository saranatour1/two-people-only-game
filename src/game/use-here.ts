import { useAuthToken } from '@convex-dev/auth/react'
import { useConvex, useMutation } from 'convex/react'
import { getFunctionName } from 'convex/server'
import { useEffect, useRef } from 'react'
import { api } from '../../convex/_generated/api'
import { CHECK_IN_LASTS_MS } from '../../convex/lib/checkIn'
import { setServerTime } from './clock'

const CHECK_IN_WHEN_LEFT_MS = 2 * 60_000
const LOOK_EVERY_MS = 15_000
const SERVER_TIME_TRIES = 4
const OTHER_TABS_REACT_AFTER_MS = 2_000

let goodbye: (() => Promise<unknown>) | null = null
export const sayGoodbye = async () => {
  await goodbye?.()
}

export function useHere(householdId: string | undefined, isOnline: boolean) {
  const convex = useConvex()
  const checkIn = useMutation(api.presence.checkIn)
  const token = useRef<string | null>(null)
  token.current = useAuthToken()
  const again = useRef<(() => void) | null>(null)

  useEffect(() => {
    if (!householdId) return
    let until = 0
    let hasSaid = false
    let knowsTime = false
    let tries = 0
    const hello = () => {
      const askedAt = Date.now()
      hasSaid = true
      tries++
      until = askedAt + CHECK_IN_LASTS_MS.open
      checkIn({ tab: 'open' })
        .then((time) => {
          if (setServerTime(time, askedAt)) knowsTime = true
        })
        .catch(() => {
          until = 0
        })
    }
    const hide = () => {
      if (until < Date.now() + CHECK_IN_LASTS_MS.hidden) return
      until = Date.now() + CHECK_IN_LASTS_MS.hidden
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

  const wasOnline = useRef(false)
  useEffect(() => {
    if (wasOnline.current && !isOnline) again.current?.()
    wasOnline.current = isOnline
  }, [isOnline])
}
