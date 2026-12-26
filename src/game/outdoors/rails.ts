import type { Parking as Pose } from '../../../convex/lib/driving.ts'
import { townNow } from './town.ts'
import type { Point } from './town.ts'

type Lines = ReadonlyArray<ReadonlyArray<Point>>

export const CLEAR_OF_RAILS_M = 2.2
const LOOKS_WITHIN_M = 18
const STEP_M = 0.25
const DIRECTIONS = 24

function toLine(
  [ax, az]: Point,
  [bx, bz]: Point,
  { x, z }: { x: number; z: number },
) {
  const [dx, dz] = [bx - ax, bz - az]
  const along = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)
  const share = Math.min(1, Math.max(0, along))
  return Math.hypot(ax + dx * share - x, az + dz * share - z)
}

export const toRails = (lines: Lines, at: { x: number; z: number }) =>
  Math.min(
    ...lines.flatMap((line) =>
      line.slice(1).map((to, index) => toLine(line[index], to, at)),
    ),
  )

const isOutside = (x: number, z: number) =>
  townNow()?.inBuilding(x, z) === undefined

type Fits = (x: number, z: number) => boolean

export function closestOffTracks<T extends Pose>(
  bike: T,
  long: number,
  fits: Fits,
  lines: Lines = townNow()?.rails ?? [],
): T | null {
  const ends = [-1, 0, 1].map((share) => ({
    x: Math.sin(bike.turn) * share * long,
    z: Math.cos(bike.turn) * share * long,
  }))
  const reach = LOOKS_WITHIN_M + long + CLEAR_OF_RAILS_M
  const close = lines.flatMap((line) =>
    line.slice(1).flatMap((to, index) => {
      const part = [line[index], to] as const
      return toLine(...part, bike) < reach ? [part] : []
    }),
  )
  const isClear = (x: number, z: number) =>
    ends.every(
      (end) =>
        toRails(close, { x: x + end.x, z: z + end.z }) >= CLEAR_OF_RAILS_M,
    )
  if (isClear(bike.x, bike.z)) return bike

  for (let away = STEP_M; away <= LOOKS_WITHIN_M; away += STEP_M)
    for (let i = 0; i < DIRECTIONS; i++) {
      const angle = (i / DIRECTIONS) * Math.PI * 2
      const x = bike.x + Math.sin(angle) * away
      const z = bike.z + Math.cos(angle) * away
      if (isClear(x, z) && ends.every((end) => fits(x + end.x, z + end.z)))
        return { ...bike, x, z }
    }
  return null
}

export const besideTracks = <T extends Pose>(
  bike: T,
  long: number,
  isFree: Fits = isOutside,
  lines?: Lines,
): T =>
  closestOffTracks(bike, long, isFree, lines) ??
  closestOffTracks(bike, long, () => true, lines) ??
  bike
