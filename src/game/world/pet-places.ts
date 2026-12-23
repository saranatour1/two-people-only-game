import { FLAT } from './levels.ts'
import type { Mood } from './mood'

export type Scene = {
  x: number
  z: number
  /** Off the floor, on something it has to jump onto. */
  y?: number
  turn: number
  /** The furniture it lies on, by the name of its seats. */
  on?: string
  /** Where on the floor it jumps from. The nearest free place without it. */
  foot?: { x: number; z: number }
}

/** Half of how wide it is when it walks round things, in metres. */
export const petRadius = (climbs: boolean) => (climbs ? 0.2 : 0.28)
/** Its back to the room, after somebody went too far. It takes the further one. */
export const SULKING: ReadonlyArray<Scene> = [
  { x: -0.6, z: 0.6, turn: -2.4 },
  { x: 5, z: -0.2, turn: -2.4 },
]
const ON_RUG = { x: FLAT.rug.x, z: FLAT.rug.z, turn: 0.6 }

/** Where it goes for each mood. Eating and begging happen beside the bowl. */
export function sceneFor(mood: Exclude<Mood, 'content'>, reach: number): Scene {
  switch (mood) {
    case 'loved':
    case 'ate':
      return { x: FLAT.bowl.x - reach, z: -2.2, turn: Math.PI / 2 }
    case 'hungry':
      return { x: FLAT.bowl.x - reach, z: -2.2, turn: 0.4 }
    case 'refused':
      return { x: 5, z: -0.2, turn: -0.9 }
    case 'bored':
      return { x: 4.6, z: 0.4, turn: 0.4 }
    case 'played':
    case 'box':
    case 'inBox':
      return ON_RUG
  }
}

/** Places a content pet likes. It changes its mind twice a minute. */
export const FLOOR: ReadonlyArray<Scene> = [
  { x: 4.4, z: 2.2, turn: 0.6 },
  { x: -5.1, z: 2.1, turn: 1.2 },
  { x: -0.6, z: 0.6, turn: 0.4 },
  { x: -4.6, z: -2.2, turn: 0.9 },
]
export const FURNITURE: ReadonlyArray<Scene> = [
  { x: -5.7, z: -3.2, y: 0.68, turn: 0.9, on: 'bed' },
  { x: 1.05, z: 2.75, y: 0.5, turn: 1.3, on: 'sofa' },
]
