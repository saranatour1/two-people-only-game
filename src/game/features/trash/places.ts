import type { BinId } from '../../../../convex/lib/trash'

/** The bins stand along the kitchen wall, from the bowl towards the shelf. */
export const BIN_LOOKS: ReadonlyArray<{ id: BinId; z: number; color: string }> =
  [
    { id: 'rest', z: -1.24, color: '#26292a' },
    { id: 'paper', z: -0.91, color: '#2f6da8' },
    { id: 'yellow', z: -0.58, color: '#e0b81e' },
    { id: 'bio', z: -0.25, color: '#6b4a2f' },
    { id: 'glass', z: 0.08, color: '#2f7d4f' },
  ]
export const BIN_X = 6.82
/** On top of a lid. */
export const LID = 0.45
export const BINS_SPOT = {
  group: 'bins',
  name: 'Bins',
  x: 6.4,
  z: -0.58,
  y: 1.25,
} as const
/** On the floor in front of the trash can, further back first. */
export const PILE: ReadonlyArray<{ x: number; z: number; turn: number }> = [
  { x: 5.85, z: -4.2, turn: 0.4 },
  { x: 6.6, z: -4.22, turn: -0.5 },
  { x: 6.2, z: -4.12, turn: 0.9 },
  { x: 5.6, z: -3.95, turn: 1.7 },
  { x: 5.95, z: -3.88, turn: -0.2 },
  { x: 5.5, z: -4.28, turn: 2.4 },
]
