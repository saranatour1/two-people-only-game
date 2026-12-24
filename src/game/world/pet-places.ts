import { FLAT } from './levels.ts'
import type { Block } from './levels'
import type { Mood } from './mood'

export type Scene = {
  x: number
  z: number
  /** Off the floor, on something it has to jump onto. */
  y?: number
  turn: number
  /** The furniture it lies on, by the name of its seats, or the box. */
  on?: string
  /** Where on the floor it jumps from. The nearest free place without it. */
  foot?: { x: number; z: number }
  /** The size of the open box it sits in, if it does. */
  box?: number
}

/** Half of how wide it is when it walks round things, in metres. */
export const petRadius = (climbs: boolean) => (climbs ? 0.2 : 0.28)
/** Its back to the room, after somebody went too far. It takes the further one. */
export const SULKING_PLACES: ReadonlyArray<Scene> = [
  { x: -0.6, z: 0.6, turn: -2.4 },
  { x: 5, z: -0.2, turn: -2.4 },
]
/** Where it plays. */
export const ON_RUG = { x: FLAT.rug.x, z: FLAT.rug.z, turn: 0.6 }

/** The same in front of the toys that stay, clear of all four of them. */
export const AT_TOYS = { x: FLAT.toys.x + 0.3, z: 2.45, turn: 0.6 }

/**
 * In the open box, on the crumpled paper. `size` and `back` are those of its
 * body.
 */
export const boxScene = (size: number, back = 0): Scene => ({
  x: FLAT.floorBox.x - Math.sin(FLAT.floorBox.turn) * back,
  z: FLAT.floorBox.z - Math.cos(FLAT.floorBox.turn) * back,
  turn: FLAT.floorBox.turn,
  y: 0.03 + 0.2 * size,
  on: 'box',
  box: size,
})
/** Where nobody can walk because of it. */
export const boxBlock = (size: number): Block => ({
  x: FLAT.floorBox.x,
  z: FLAT.floorBox.z,
  w: 0.62 * size,
  d: 0.72 * size,
})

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
    case 'atToys':
      return AT_TOYS
    case 'played':
    // Somebody was very quick to take it away again.
    case 'box':
      return ON_RUG
  }
}

/** Places a content pet likes. It changes its mind twice a minute. */
export const RESTING_PLACES: ReadonlyArray<Scene> = [
  { x: 4.4, z: 2.2, turn: 0.6 },
  { x: -5.1, z: 2.1, turn: 1.2 },
  { x: -0.6, z: 0.6, turn: 0.4 },
  { x: -4.6, z: -2.2, turn: 0.9 },
]
export const FURNITURE: ReadonlyArray<Scene> = [
  { x: -5.7, z: -3.2, y: 0.68, turn: 0.9, on: 'bed' },
  { x: 1.05, z: 2.75, y: 0.5, turn: 1.3, on: 'sofa' },
]
