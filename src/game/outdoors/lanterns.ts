import { tint } from './builder'
import type { Vec } from './builder'
import { LAMPS } from '../features/heidepark/layout'
import { hasShop } from './houses'
import { LIMITS } from './places'
import type { Town } from './town'
import { Wall } from './wall'
import type { Parts } from './wall'

const IRON = tint('#23272a')
/** The glass reads this colour as a lamp; see materials.ts. */
export const LAMP_GLASS = tint('#f4e6bd')

/** How far from each other, and how high they hang. */
const APART = 17
const UP = 3.55
const OUT = 0.62

/** What falls out of a lit shop onto the pavement. */
export type Spill = { x: number; z: number; turn: number; width: number }

/** One for every shop front that you can walk up to. */
export const shopLight = (town: Town): Array<Spill> =>
  town.buildings.filter(hasShop).flatMap(({ ring, shops }) =>
    shops.flatMap((index) => {
      const wall = new Wall(ring[index], ring[(index + 1) % ring.length])
      const [x, , z] = wall.at(wall.length / 2, 0)
      const reached =
        wall.length > 3 &&
        x > LIMITS.minX - 30 &&
        x < LIMITS.maxX + 30 &&
        z > LIMITS.minZ - 30 &&
        z < LIMITS.maxZ + 30
      return reached ? [{ x, z, turn: wall.turn, width: wall.length }] : []
    }),
  )

/**
 * Lanterns on the corners of the houses along the streets. Returns where light
 * comes from in town, the street lamps on posts included.
 */
export function hangLanterns(parts: Parts, town: Town) {
  const lamps: Array<Vec> = []
  const open = (wall: Wall, out: number) => {
    const [x, , z] = wall.at(0.5, 0, out)
    return !town.inBuilding(x, z)
  }
  for (const { ring, streets, kind, height, floors } of town.buildings) {
    if (kind === 1 || (floors < 2 && height < 7)) continue
    for (const index of streets) {
      const wall = new Wall(ring[index], ring[(index + 1) % ring.length])
      const [x, , z] = wall.at(0.5, 0)
      if (
        wall.length < 4 ||
        x < LIMITS.minX ||
        x > LIMITS.maxX + 20 ||
        z < LIMITS.minZ - 20 ||
        z > LIMITS.maxZ + 20 ||
        !open(wall, 1) ||
        !open(wall, 4) ||
        lamps.some((lamp) => Math.hypot(lamp[0] - x, lamp[2] - z) < APART)
      )
        continue
      const { trim, glass } = parts
      wall.block(trim, 0.5, UP + 0.2, [0.12, 0.34, 0.03], IRON, 0)
      trim.bar(
        wall.at(0.5, UP + 0.42, 0),
        wall.at(0.5, UP + 0.42, OUT),
        0.035,
        IRON,
      )
      trim.bar(
        wall.at(0.5, UP + 0.22, 0),
        wall.at(0.5, UP + 0.42, OUT * 0.6),
        0.025,
        IRON,
      )
      wall.block(trim, 0.5, UP + 0.32, [0.3, 0.06, 0.3], IRON, OUT - 0.15)
      wall.block(glass, 0.5, UP, [0.2, 0.32, 0.2], LAMP_GLASS, OUT - 0.1)
      wall.block(trim, 0.5, UP - 0.05, [0.24, 0.05, 0.24], IRON, OUT - 0.12)
      lamps.push(wall.at(0.5, UP + 0.1, OUT + 0.25))
    }
  }
  for (const [x, z] of town.props.street_lamp ?? [])
    if (
      x > LIMITS.minX - 60 &&
      x < LIMITS.maxX + 60 &&
      z > LIMITS.minZ - 60 &&
      z < LIMITS.maxZ + 60
    )
      lamps.push([x, 3.6, z])
  for (const { x, z } of LAMPS) lamps.push([x, 3.6, z])
  return lamps
}
