import { STANDS } from '../../../../convex/lib/rental.ts'
import type { Parking as Pose } from '../../../../convex/lib/driving.ts'
import type { Block } from '../../world/levels.ts'
import { fromMiddle } from './roll.ts'

export const POST = { left: -1.72, ahead: -0.75 }
const THICK = 0.12

export const BLOCKS: ReadonlyArray<Block> = STANDS.map(({ x, z, turn }) => ({
  x: x + Math.cos(turn) * POST.left + Math.sin(turn) * POST.ahead,
  z: z - Math.sin(turn) * POST.left + Math.cos(turn) * POST.ahead,
  w: THICK,
  d: THICK,
}))

export const arrivalAt = (stand: Pose, outfit: 0 | 1) => ({
  ...fromMiddle(stand, outfit === 0 ? 0.75 : -0.75, 1.75),
  turn: stand.turn + Math.PI,
})

export function awayFrom(
  { x, z, turn }: Pose,
  long: number,
  you: { x: number; z: number },
) {
  const [dx, dz] = [you.x - x, you.z - z]
  const along = dx * Math.sin(turn) + dz * Math.cos(turn)
  const aside = dx * Math.cos(turn) - dz * Math.sin(turn)
  return Math.hypot(aside, Math.max(0, Math.abs(along) - long))
}

const SIDES: ReadonlyArray<readonly [number, number]> = [
  [0.65, -0.2],
  [-0.65, -0.2],
  [0.65, 0.5],
  [-0.65, 0.5],
  [0, -1.75],
  [0, 1.75],
  [1.1, 0],
  [-1.1, 0],
]
export function besideIt(
  it: Pose,
  long: number,
  isFree: (x: number, z: number) => boolean,
) {
  for (const [left, ahead] of SIDES) {
    const at = fromMiddle(it, left, ahead * long)
    if (isFree(at.x, at.z)) return { ...at, turn: it.turn }
  }
  return null
}
