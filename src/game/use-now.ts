import { useEffect, useState } from 'react'
import { serverNow } from './clock'

/** The server's time, once a second. Needs, parcels and shifts are calculated from it. */
export function useNow() {
  const [now, setNow] = useState(serverNow)
  useEffect(() => {
    const timer = setInterval(() => setNow(serverNow()), 1_000)
    return () => clearInterval(timer)
  }, [])
  return now
}
