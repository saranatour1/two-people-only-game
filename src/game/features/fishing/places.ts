import { WATERS } from '../../../../convex/lib/fishing.ts'
import type { Water } from '../../../../convex/lib/fishing.ts'
import type { Block } from '../../world/levels'

type At = { x: number; z: number }

export const from = (
  { x, z }: At,
  turn: number,
  ahead: number,
  left = 0,
): At => ({
  x: x + Math.sin(turn) * ahead + Math.cos(turn) * left,
  z: z + Math.cos(turn) * ahead - Math.sin(turn) * left,
})

export const middleOf = ({ stands: [one, other] }: Water): At => ({
  x: (one.x + other.x) / 2,
  z: (one.z + other.z) / 2,
})

export const BUCKET = { ahead: -0.55, left: 0, wide: 0.34 }
const SIGN = { ahead: -0.2, left: 3, wide: 0.16 }

export const signOf = ({ signAt }: Water) => ({
  ...SIGN,
  left: signAt ?? SIGN.left,
})

export const BLOCKS: ReadonlyArray<Block> = WATERS.flatMap((water: Water) =>
  [BUCKET, signOf(water)].map(({ ahead, left, wide }) => ({
    ...from(middleOf(water), water.turn, ahead, left),
    w: wide,
    d: wide,
  })),
)

export const arrivalAt = (water: Water) => ({
  ...from(middleOf(water), water.turn, -2.6),
  turn: water.turn,
})
