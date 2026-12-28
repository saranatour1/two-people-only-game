import type { Seat } from '../../world/seats'
import { BENCHES } from './layout.ts'

const APART_M = 0.27
export const SEATS: ReadonlyArray<Seat> = BENCHES.flatMap(
  ({ x, z, turn }, bench) => {
    const at = (aside: number, ahead: number) => ({
      x: x + Math.cos(turn) * aside + Math.sin(turn) * ahead,
      z: z - Math.sin(turn) * aside + Math.cos(turn) * ahead,
    })
    const group = `heidepark-bench-${bench}`
    return [-APART_M, APART_M].map((side, index): Seat => ({
      id: `${group}-${index}`,
      place: 'town',
      group,
      pose: 'sit',
      ...at(side, 0.08),
      turn,
      y: 0.05,
      leave: [at(side, 0.8), at(side, -0.8)],
    }))
  },
)
