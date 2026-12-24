import type { Block } from '../../world/levels'

export const BODY_RADIUS_M = 0.26
const HURTS_FROM_SPEED = { corner: 1.6, side: 3 }
const CORNER_SIZE_M = 0.08
export const MIN_RUN_UP_M = 0.5
export const AGAIN_MS = 5_000

export const covers = (block: Block, x: number, z: number) =>
  Math.abs(x - block.x) < block.w / 2 + BODY_RADIUS_M &&
  Math.abs(z - block.z) < block.d / 2 + BODY_RADIUS_M

export function stubbedOn(
  blocks: ReadonlyArray<Block>,
  { x, z }: { x: number; z: number },
  speed: number,
): string | null {
  const hit = blocks.find((block) => block.toe && covers(block, x, z))
  if (!hit) return null
  const isCorner =
    Math.abs(x - hit.x) > hit.w / 2 - CORNER_SIZE_M &&
    Math.abs(z - hit.z) > hit.d / 2 - CORNER_SIZE_M
  return speed > (isCorner ? HURTS_FROM_SPEED.corner : HURTS_FROM_SPEED.side)
    ? hit.toe!
    : null
}
