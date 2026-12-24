import { tint } from './builder'
import type { Vec } from './builder'
import { LAMPS } from '../features/heidepark/layout'
import { hasShop } from './houses'
import { WALKING_LIMITS } from './places'
import type { Town } from './town'
import { Wall } from './wall'
import type { Parts } from './wall'

const IRON = tint('#23272a')
/** The glass reads this colour as a lamp; see materials.ts. */
export const LAMP_GLASS = tint('#f4e6bd')

/** How far from each other, and how high they hang. */
const LANTERNS_APART_M = 17
const LANTERN_HEIGHT_M = 3.55
const LANTERN_FROM_WALL_M = 0.62

/** What falls out of a lit shop onto the pavement. */
export type ShopLight = { x: number; z: number; turn: number; width: number }

/** One for every shop front that you can walk up to. */
export const shopLight = (town: Town): Array<ShopLight> =>
  town.buildings.filter(hasShop).flatMap(({ ring, shops }) =>
    shops.flatMap((index) => {
      const wall = new Wall(ring[index], ring[(index + 1) % ring.length])
      const [x, , z] = wall.at(wall.length / 2, 0)
      const reached =
        wall.length > 3 &&
        x > WALKING_LIMITS.minX - 30 &&
        x < WALKING_LIMITS.maxX + 30 &&
        z > WALKING_LIMITS.minZ - 30 &&
        z < WALKING_LIMITS.maxZ + 30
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
        x < WALKING_LIMITS.minX ||
        x > WALKING_LIMITS.maxX + 20 ||
        z < WALKING_LIMITS.minZ - 20 ||
        z > WALKING_LIMITS.maxZ + 20 ||
        !open(wall, 1) ||
        !open(wall, 4) ||
        lamps.some(
          (lamp) => Math.hypot(lamp[0] - x, lamp[2] - z) < LANTERNS_APART_M,
        )
      )
        continue
      const { trim, glass } = parts
      wall.block(trim, 0.5, LANTERN_HEIGHT_M + 0.2, [0.12, 0.34, 0.03], IRON, 0)
      trim.bar(
        wall.at(0.5, LANTERN_HEIGHT_M + 0.42, 0),
        wall.at(0.5, LANTERN_HEIGHT_M + 0.42, LANTERN_FROM_WALL_M),
        0.035,
        IRON,
      )
      trim.bar(
        wall.at(0.5, LANTERN_HEIGHT_M + 0.22, 0),
        wall.at(0.5, LANTERN_HEIGHT_M + 0.42, LANTERN_FROM_WALL_M * 0.6),
        0.025,
        IRON,
      )
      wall.block(
        trim,
        0.5,
        LANTERN_HEIGHT_M + 0.32,
        [0.3, 0.06, 0.3],
        IRON,
        LANTERN_FROM_WALL_M - 0.15,
      )
      wall.block(
        glass,
        0.5,
        LANTERN_HEIGHT_M,
        [0.2, 0.32, 0.2],
        LAMP_GLASS,
        LANTERN_FROM_WALL_M - 0.1,
      )
      wall.block(
        trim,
        0.5,
        LANTERN_HEIGHT_M - 0.05,
        [0.24, 0.05, 0.24],
        IRON,
        LANTERN_FROM_WALL_M - 0.12,
      )
      lamps.push(
        wall.at(0.5, LANTERN_HEIGHT_M + 0.1, LANTERN_FROM_WALL_M + 0.25),
      )
    }
  }
  for (const [x, z] of town.props.street_lamp ?? [])
    if (
      x > WALKING_LIMITS.minX - 60 &&
      x < WALKING_LIMITS.maxX + 60 &&
      z > WALKING_LIMITS.minZ - 60 &&
      z < WALKING_LIMITS.maxZ + 60
    )
      lamps.push([x, 3.6, z])
  for (const { x, z } of LAMPS) lamps.push([x, 3.6, z])
  return lamps
}
