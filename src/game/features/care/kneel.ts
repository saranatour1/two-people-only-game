import { FLAT_EITHER_WAY } from '../../world/levels.ts'
import type { Level } from '../../world/levels'
import { isFree } from '../../world/path.ts'
import type { Point } from '../../world/path'
import { boxBlock } from '../../world/pet-places.ts'

const WAYS = 24
const BODY = 0.26
/** Two people this far apart do not reach through each other. */
const KNEEL_APART_M = 0.85

/** The flat with the open box in it, which is as big as the pet needs. */
export const floorWith = (box: number) => ({
  bounds: FLAT_EITHER_WAY.bounds,
  blocks: [...FLAT_EITHER_WAY.blocks, boxBlock(box)],
})
/** How far from the middle of the box you kneel, with room for its flaps. */
export const besideBox = (box: number) => BODY + 0.44 * box

/**
 * Where to kneel beside the pet: within arm's reach, as close to where you
 * stand as possible, and not in the lap of your partner.
 */
export function kneelAt(
  floor: Pick<Level, 'bounds' | 'blocks'>,
  pet: Point,
  { you, partner, away }: { you: Point; partner: Point | null; away: number },
): (Point & { turn: number }) | null {
  const from = Math.atan2(you.x - pet.x, you.z - pet.z)
  let best: { off: number; at: Point & { turn: number } } | null = null
  for (let i = 0; i < WAYS; i++) {
    const way = from + (i / WAYS) * Math.PI * 2
    const at = {
      x: pet.x + Math.sin(way) * away,
      z: pet.z + Math.cos(way) * away,
      turn: Math.atan2(-Math.sin(way), -Math.cos(way)),
    }
    if (!isFree(floor, at, BODY)) continue
    if (
      partner &&
      Math.hypot(at.x - partner.x, at.z - partner.z) < KNEEL_APART_M
    )
      continue
    const off = Math.min(i, WAYS - i)
    if (!best || off < best.off) best = { off, at }
  }
  return best?.at ?? null
}
