import { useEffect, useRef } from 'react'
import { timeAtHome } from './clock'
import { closedNow } from '../../convex/lib/hours'
import type { OpensId } from '../../convex/lib/hours'
import { useNow } from './use-now'

export function useClosing(id: OpensId, inside: boolean, leave: () => void) {
  const isOver = closedNow(id, timeAtHome(useNow())) !== null && inside
  const latest = useRef(leave)
  latest.current = leave
  useEffect(() => {
    if (isOver) latest.current()
  }, [isOver])
}
