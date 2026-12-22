import { ConvexError } from 'convex/values'
import { useState } from 'react'

/** Runs a move and keeps the server's reason when it says no. */
export function useAction() {
  const [problem, setProblem] = useState<string | null>(null)
  async function run(move: () => Promise<unknown>) {
    setProblem(null)
    try {
      await move()
    } catch (error) {
      if (!(error instanceof ConvexError)) console.error(error)
      setProblem(
        error instanceof ConvexError && typeof error.data === 'string'
          ? error.data
          : 'That did not reach the house. Try again.',
      )
    }
  }
  return { problem, run, clear: () => setProblem(null) }
}
