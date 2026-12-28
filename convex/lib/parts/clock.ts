import type { clock as rows } from '../rows/clock.ts'
import { definePart } from './part.ts'

export const clock = definePart<{ pausedAt?: number } | undefined, typeof rows>(
  {
    toRows: (value) => ({
      state: value && {
        isRunning: value.pausedAt === undefined,
        pausedAt: value.pausedAt,
      },
    }),
    fromRows: ({ state: [state] }) => state && { pausedAt: state.pausedAt },
  },
)
