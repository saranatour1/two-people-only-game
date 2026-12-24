import { POST_OFFICE } from '../../../../convex/lib/post.ts'
import type { Block } from '../../world/levels'

export const FRONT = { width: 4.2, depth: 1.72 } as const
export const LETTERBOX = { x: 2.55, z: -1.35 } as const

const [cos, sin] = [Math.cos(POST_OFFICE.turn), Math.sin(POST_OFFICE.turn)]
const inTown = (at: { x: number; z: number }) => ({
  x: POST_OFFICE.x + at.x * cos + at.z * sin,
  z: POST_OFFICE.z - at.x * sin + at.z * cos,
})

const BLOCKS_PER_FRONT = 6
const slice = FRONT.width / BLOCKS_PER_FRONT
const deep = FRONT.depth + 0.22
export const BLOCKS: ReadonlyArray<Block> = [
  ...Array.from({ length: BLOCKS_PER_FRONT }, (_, index) => ({
    ...inTown({
      x: (index + 0.5 - BLOCKS_PER_FRONT / 2) * slice,
      z: 0.22 - deep / 2,
    }),
    w: slice * Math.abs(cos) + deep * Math.abs(sin),
    d: slice * Math.abs(sin) + deep * Math.abs(cos),
    tall: true as const,
  })),
  { ...inTown(LETTERBOX), w: 0.5, d: 0.6 },
]

export const COUNTER = inTown({ x: 0, z: 0.8 })
export const ARRIVAL = {
  ...inTown({ x: 0, z: 3.4 }),
  turn: POST_OFFICE.turn + Math.PI,
}
