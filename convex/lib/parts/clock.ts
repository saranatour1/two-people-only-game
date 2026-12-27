import type { Clock } from '../clock.ts'
import type { clock as rows } from '../rows/clock.ts'
import { definePart } from './part.ts'

export const clock = definePart<Clock | undefined, typeof rows>({
  toRows: (value) => ({
    state: value && { isRunning: value.pausedAt === undefined, ...value },
  }),
  fromRows: ({ state: [state] }) =>
    state && {
      pausedAt: state.pausedAt,
      aheadMs: state.aheadMs,
      racesSince: state.racesSince,
    },
})
