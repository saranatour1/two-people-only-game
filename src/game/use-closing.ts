import { useEffect, useRef } from 'react'
import { closedNow } from '../../convex/lib/hours'
import type { OpensId } from '../../convex/lib/hours'
import { useNow } from './use-now'

/**
 * Takes you outside once a place has closed. `inside` is false while you are
 * somewhere else, and for as long as you still have something to finish there.
 */
export function useClosing(id: OpensId, inside: boolean, leave: () => void) {
  const isOver = closedNow(id, useNow()) !== null && inside
  const latest = useRef(leave)
  latest.current = leave
  useEffect(() => {
    if (isOver) latest.current()
  }, [isOver])
}
