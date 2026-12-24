import { ConvexError } from 'convex/values'
import { useCallback, useEffect, useRef, useState } from 'react'

const NOTE_SHOWN_MS = 4_000

/** Runs one move at a time, and keeps the server's reason when it says no. */
export function useAction() {
  const [problem, setProblem] = useState<string | null>(null)
  const busy = useRef(false)

  useEffect(() => {
    if (!problem) return
    const timer = setTimeout(() => setProblem(null), NOTE_SHOWN_MS)
    return () => clearTimeout(timer)
  }, [problem])

  /** True when the move went through. */
  const run = useCallback(async (move: () => Promise<unknown>) => {
    if (busy.current) return false
    busy.current = true
    setProblem(null)
    try {
      await move()
      return true
    } catch (error) {
      if (!(error instanceof ConvexError)) console.error(error)
      setProblem(
        error instanceof ConvexError && typeof error.data === 'string'
          ? error.data
          : 'That did not work. Try again.',
      )
      return false
    } finally {
      busy.current = false
    }
  }, [])
  return { problem, run }
}

export type Run = ReturnType<typeof useAction>['run']
