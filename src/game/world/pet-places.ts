import { FLAT } from './levels.ts'
import type { Block } from './levels'
import type { Mood } from './mood'

export type Scene = {
  x: number
  z: number
  y?: number
  turn: number
  on?: string
  foot?: { x: number; z: number }
  box?: number
}

export const petRadius = (climbs: boolean) => (climbs ? 0.2 : 0.28)
export const SULKING_PLACES: ReadonlyArray<Scene> = [
  { x: -0.6, z: 0.6, turn: -2.4 },
  { x: 5, z: -0.2, turn: -2.4 },
]
export const ON_RUG = { x: FLAT.rug.x, z: FLAT.rug.z, turn: 0.6 }

export const AT_TOYS = { x: FLAT.toys.x + 0.3, z: 2.45, turn: 0.6 }

export const boxScene = (size: number, back = 0): Scene => ({
  x: FLAT.floorBox.x - Math.sin(FLAT.floorBox.turn) * back,
  z: FLAT.floorBox.z - Math.cos(FLAT.floorBox.turn) * back,
  turn: FLAT.floorBox.turn,
  y: 0.03 + 0.2 * size,
  on: 'box',
  box: size,
})
export const boxBlock = (size: number): Block => ({
  x: FLAT.floorBox.x,
  z: FLAT.floorBox.z,
  w: 0.62 * size,
  d: 0.72 * size,
})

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
    case 'box':
      return ON_RUG
  }
}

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
