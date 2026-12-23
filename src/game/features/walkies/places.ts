import { CAFE } from '../../../../convex/lib/walkies'
import type { Seat } from '../../world/seats'
import { placeBeside } from './steer'

/** Benches of the town that stand free, and the way they face. */
const BENCHES = [
  { x: 41.4, z: 37.8, turn: 0 },
  { x: 48.7, z: 36.2, turn: 0.2 },
  { x: -19.4, z: 37.4, turn: -1.47 },
  { x: -19.6, z: 34, turn: -1.57 },
  { x: -37.9, z: 68, turn: -2.02 },
  { x: -38.5, z: 71.5, turn: -2.01 },
  { x: -48.4, z: 76.1, turn: 2.95 },
  { x: -51.7, z: 74.5, turn: 3.14 },
  { x: 34.4, z: 105.3, turn: 2.95 },
  { x: -30.3, z: 140.7, turn: 0.59 },
] as const

/** Room for two on each. */
export const BENCH_SEATS: ReadonlyArray<Seat> = BENCHES.flatMap(
  (bench, index) =>
    [0.28, -0.28].map((side, half): Seat => ({
      id: `bench-${index}-${half}`,
      place: 'town',
      group: `bench-${index}`,
      pose: 'sit',
      ...placeBeside(bench, side, 0.06),
      turn: bench.turn,
      y: 0,
      leave: [0.95, 1.4, 2].map((ahead) => placeBeside(bench, side, ahead)),
    })),
)
export const BENCH_SPOTS = BENCHES.map((bench, index) => ({
  group: `bench-${index}`,
  ...placeBeside(bench, 0, 0.5),
}))
export { CAFE }

/** Beside the doors of the supermarket, where pets have to wait. */
export const WAITS_AT = { x: -327.4, z: 225.4, turn: Math.PI } as const

/** The hook with the lead, beside the front door. */
export const HOOK = { x: -6.93, y: 1.45, z: 3.12 } as const
