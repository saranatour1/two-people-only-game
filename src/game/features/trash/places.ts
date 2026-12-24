import { BINS_AT } from '../../../../convex/lib/trash.ts'
import type { BinId } from '../../../../convex/lib/trash.ts'
import type { Block } from '../../world/levels'

/** The way the wall faces: across the street. */
export const WALL_FACES = -1.386
const APART = 0.7

type BinLook = {
  id: BinId
  body: string
  lid: string
  /** The middle of it, and the way it faces. */
  x: number
  z: number
  turn: number
}

/** Four at the wall, from left to right when you stand in front of them. */
const ROW_LOOKS: ReadonlyArray<Pick<BinLook, 'id' | 'body' | 'lid'>> = [
  { id: 'paper', body: '#33383a', lid: '#2f6da8' },
  { id: 'yellow', body: '#33383a', lid: '#e5bd1c' },
  { id: 'bio', body: '#33383a', lid: '#7a4f2c' },
  { id: 'rest', body: '#5b6265', lid: '#4c5356' },
]
export const WHEELED: ReadonlyArray<BinLook> = ROW_LOOKS.map((look, index) => {
  const along = (index - 1.5) * APART
  return {
    ...look,
    x: BINS_AT.x + Math.cos(WALL_FACES) * along,
    z: BINS_AT.z - Math.sin(WALL_FACES) * along,
    turn: WALL_FACES,
  }
})
/** Nobody has glass at the house. The whole street shares this one. */
export const GLASS: BinLook = {
  id: 'glass',
  body: '#3c6b50',
  lid: '#2c5240',
  x: 24.3,
  z: 46.9,
  turn: -0.35,
}
export const BIN_PLACES = [...WHEELED, GLASS]
export const BLOCKS: ReadonlyArray<Block> = [
  ...WHEELED.map(({ x, z }) => ({ x, z, w: 0.76, d: 0.7 })),
  { x: GLASS.x, z: GLASS.z, w: 1.9, d: 1.5 },
]

/** `out` is how far in front of the middle, in metres. */
export const inFront = ({ x, z, turn }: BinLook, out: number) => ({
  x: x + Math.sin(turn) * out,
  z: z + Math.cos(turn) * out,
})

/** On top of a lid. */
export const LID_HEIGHT_M = 1.12
export const GLASS_TOP = 1.5

/** On the floor in front of the bin, further back first. */
export const PILE: ReadonlyArray<{ x: number; z: number; turn: number }> = [
  { x: 6.15, z: -4.22, turn: 0.2 },
  { x: 6.7, z: -4.2, turn: -0.12 },
  { x: 5.6, z: -4.08, turn: 1.7 },
  { x: 6.68, z: -3.65, turn: 0.1 },
  { x: 6.13, z: -3.66, turn: -0.2 },
  { x: 5.58, z: -3.52, turn: 1.4 },
  { x: 6.12, z: -3.13, turn: 0.3 },
  { x: 5.58, z: -2.99, turn: -0.25 },
  { x: 5.05, z: -4.05, turn: 0.15 },
  { x: 5.05, z: -3.5, turn: -0.1 },
]
