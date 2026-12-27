import { useMutation } from 'convex/react'
import { useEffect, useRef } from 'react'
import { api } from '~/lib/api'
import { CHECK_IN_LASTS_MS } from '../../convex/lib/checkIn'
import { setServerTime } from './clock'
import { isCutShort } from './cut-short'
import { useCallWhileClosing } from './use-call-while-closing'

const CHECK_IN_WHEN_LEFT_MS = 2 * 60_000
const LOOK_EVERY_MS = 15_000
const SERVER_TIME_TRIES = 4
const OTHER_TABS_REACT_AFTER_MS = 2_000

let goodbye: (() => Promise<unknown>) | null = null
export const sayGoodbye = async () => {
  await goodbye?.()
}

export function useHere(
  householdId: string | undefined,
  onlineUntil: number | null,
  onOtherLeft: () => void,
) {
  const checkIn = useMutation(api.presence.checkIn)
  const callWhileClosing = useCallWhileClosing()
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
      await callWhileClosing(api.presence.checkIn, { tab: 'closed' })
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
  }, [householdId, callWhileClosing, checkIn])

  const wasUntil = useRef<number | null>(null)
  useEffect(() => {
    const hasToSayAgain = isCutShort(
      wasUntil.current,
      onlineUntil,
      document.hidden,
    )
    wasUntil.current = onlineUntil
    if (!hasToSayAgain) return
    again.current?.()
    if (!document.hidden) onOtherLeft()
  }, [onlineUntil, onOtherLeft])
}
