import { BINS_AT } from '../../../../convex/lib/trash'
import type { BinId } from '../../../../convex/lib/trash'

/** The way the wall faces: across the street. */
export const TURN = -1.386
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
    x: BINS_AT.x + Math.cos(TURN) * along,
    z: BINS_AT.z - Math.sin(TURN) * along,
    turn: TURN,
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

/** `out` is how far in front of the middle, in metres. */
export const inFront = ({ x, z, turn }: BinLook, out: number) => ({
  x: x + Math.sin(turn) * out,
  z: z + Math.cos(turn) * out,
})

/** On top of a lid. */
export const LID = 1.12
export const GLASS_TOP = 1.5

/** On the floor in front of the bin, further back first. */
export const PILE: ReadonlyArray<{ x: number; z: number; turn: number }> = [
  { x: 5.85, z: -4.2, turn: 0.4 },
  { x: 6.6, z: -4.22, turn: -0.5 },
  { x: 6.2, z: -4.12, turn: 0.9 },
  { x: 5.6, z: -3.95, turn: 1.7 },
  { x: 5.95, z: -3.88, turn: -0.2 },
  { x: 5.5, z: -4.28, turn: 2.4 },
]
