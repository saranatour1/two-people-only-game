import { useEffect, useRef, useState } from 'react'

const SHOWN_MS = 7_000

export function useNews<T extends { at: number }>(
  latest: T | null | undefined,
): T | null {
  const [shown, setShown] = useState<T | null>(null)
  const seen = useRef<number>(undefined)
  const at = latest?.at ?? 0
  const known = latest !== undefined
  useEffect(() => {
    if (!known) {
      seen.current = undefined
      setShown(null)
      return
    }
    const before = seen.current
    seen.current = at
    if (before !== undefined && latest && at > before) setShown(latest)
  }, [at, known])
  useEffect(() => {
    if (!shown) return
    const timer = setTimeout(() => setShown(null), SHOWN_MS)
    return () => clearTimeout(timer)
  }, [shown])
  return shown
}
