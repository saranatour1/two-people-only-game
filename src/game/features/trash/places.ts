import { BINS_AT } from '../../../../convex/lib/trash'
import type { BinId } from '../../../../convex/lib/trash'

/** From left to right, when you stand in front of them. */
export const BIN_LOOKS: ReadonlyArray<{ id: BinId; color: string }> = [
  { id: 'paper', color: '#2f6da8' },
  { id: 'yellow', color: '#e0b81e' },
  { id: 'bio', color: '#7a4f2c' },
  { id: 'glass', color: '#2f7d4f' },
  { id: 'rest', color: '#26292a' },
]
const APART = 0.68
/** The way the wall faces: across the street. */
export const TURN = -1.386
/** How far along the row a bin stands from its middle. */
export const along = (index: number) => (index - 2) * APART
/** `out` is how far in front of the bin, in metres. */
export const binAt = (index: number, out = 0) => ({
  x: BINS_AT.x + Math.cos(TURN) * along(index) + Math.sin(TURN) * out,
  z: BINS_AT.z - Math.sin(TURN) * along(index) + Math.cos(TURN) * out,
})
/** On top of a lid. */
export const LID = 1.1

/** On the floor in front of the trash can, further back first. */
export const PILE: ReadonlyArray<{ x: number; z: number; turn: number }> = [
  { x: 5.85, z: -4.2, turn: 0.4 },
  { x: 6.6, z: -4.22, turn: -0.5 },
  { x: 6.2, z: -4.12, turn: 0.9 },
  { x: 5.6, z: -3.95, turn: 1.7 },
  { x: 5.95, z: -3.88, turn: -0.2 },
  { x: 5.5, z: -4.28, turn: 2.4 },
]
