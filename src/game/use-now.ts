import { useEffect, useState } from 'react'
import { serverNow } from './clock'

/**
 * Everybody who waits for the next second. One clock wakes them all at once, so
 * that the page is worked out once a second and not once for each of them.
 */
const watchers = new Set<(now: number) => void>()
let timer: ReturnType<typeof setInterval> | undefined

function watch(tell: (now: number) => void) {
  watchers.add(tell)
  timer ??= setInterval(() => {
    const now = serverNow()
    watchers.forEach((one) => one(now))
  }, 1_000)
  return () => {
    watchers.delete(tell)
    if (watchers.size) return
    clearInterval(timer)
    timer = undefined
  }
}

/** The server's time, once a second. Needs, parcels and shifts are calculated from it. */
export function useNow() {
  const [now, setNow] = useState(serverNow)
  useEffect(() => watch(setNow), [])
  return now
}
