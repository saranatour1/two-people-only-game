import { useEffect, useState } from 'react'

/** Browsers slow down hidden tabs after this long, so check-ins would come late. */
const AWAY_AFTER_MS = 5 * 60_000

/** True once this tab has been in the background for a while. */
export function useAway() {
  const [isAway, setIsAway] = useState(false)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const look = () => {
      clearTimeout(timer)
      if (document.visibilityState === 'hidden')
        timer = setTimeout(() => setIsAway(true), AWAY_AFTER_MS)
      else setIsAway(false)
    }
    look()
    document.addEventListener('visibilitychange', look)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', look)
    }
  }, [])
  return isAway
}
