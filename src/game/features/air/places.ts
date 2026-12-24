import type { Air, WindowIs } from '../../../../convex/lib/air'
import { ARMCHAIR } from '../../world/levels.ts'
import type { Block } from '../../world/levels'
import type { Seat } from '../../world/seats'

export const WINDOW = { x: -7, y: 1.6, z: 1.2, width: 1.8, height: 1.4 }
export const THERMOSTAT = { x: -6.9, y: 0.65, z: 1.95 }

export const CHAIR = {
  front: { x: -6.1, z: 1.2, turn: Math.PI / 2 - 0.2 },
  aside: { x: -4.4, z: 0.95, turn: Math.PI / 2 - 0.45 },
}
export type ChairIs = keyof typeof CHAIR
export const chairOf = ({ aside }: Pick<Air, 'aside'>): ChairIs =>
  aside ? 'aside' : 'front'
export const seatGroup = (chair: ChairIs) =>
  chair === 'aside' ? 'armchair-aside' : 'armchair'

const seat = (chair: ChairIs, leave: { x: number; z: number }): Seat => {
  const { x, z, turn } = CHAIR[chair]
  return {
    id: seatGroup(chair),
    place: 'flat',
    group: seatGroup(chair),
    pose: 'sit',
    x: x + Math.sin(turn) * 0.18,
    z: z + Math.cos(turn) * 0.18,
    turn,
    y: 0.08,
    leave: [leave],
  }
}
export const CHAIR_SEATS: ReadonlyArray<Seat> = [
  seat('front', { x: -5.4, z: 1.1 }),
  seat('aside', { x: -3.5, z: 1.35 }),
]

const WAY = {
  x: CHAIR.aside.x - CHAIR.front.x,
  z: CHAIR.aside.z - CHAIR.front.z,
}
export const CHAIR_PUSHED_M = Math.hypot(WAY.x, WAY.z)
const MOVER_FROM_CHAIR_M = 0.88
export const holdAt = (chair: { x: number; z: number }) => ({
  x: chair.x + (WAY.x / CHAIR_PUSHED_M) * MOVER_FROM_CHAIR_M,
  z: chair.z + (WAY.z / CHAIR_PUSHED_M) * MOVER_FROM_CHAIR_M,
  turn: Math.atan2(-WAY.x, -WAY.z),
})

const SASH: Block = { x: -6.58, z: 0.32, w: 0.84, d: 0.08 }

export const blocksOf = (chair: ChairIs, window: WindowIs): Array<Block> => [
  ARMCHAIR[chair],
  ...(window === 'open' ? [SASH] : []),
]

export const lookoutAt = (chair: ChairIs) => ({
  ...(chair === 'aside' ? { x: -6.25, z: 1.1 } : { x: -5.85, z: 0.45 }),
  turn: -Math.PI / 2,
})
export const isAtWindow = ({
  x,
  z,
  turn,
}: {
  x: number
  z: number
  turn: number
}) => Math.hypot(x + 6.2, z - 0.9) < 1.1 && Math.sin(turn) < -0.7
