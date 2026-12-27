import { LINE } from '../../../../convex/lib/racing.ts'
import type { Colour } from '../../../../convex/lib/racing.ts'
import type { Parking as Pose } from '../../../../convex/lib/driving.ts'
import type { Block } from '../../world/levels.ts'
import { fromCar } from '../driving/drive.ts'

type Point = { x: number; z: number }

const ROAD: ReadonlyArray<readonly [x: number, z: number]> = [
  [-116.8, 12.1],
  [-115.8, 24],
  [-115.3, 36],
  [-114.6, 48],
  [-114, 59.8],
  [-113.4, 71.6],
  [-114, 83.1],
  [-112.6, 94.6],
  [-113.5, 106.4],
  [-115.5, 118.2],
  [-119.4, 129.4],
  [-124.2, 140.6],
  [-129.5, 151.3],
  [-135.8, 161.4],
  [-143.2, 170.9],
  [-151.9, 179.5],
  [-161.6, 187.3],
  [-172.2, 193.8],
  [-182.6, 200.3],
  [-193.7, 205.7],
  [-204.3, 211.9],
  [-214.5, 218.5],
  [-224.6, 225.1],
  [-233.9, 221.7],
  [-241, 211.9],
  [-245.6, 200.8],
  [-248.8, 189.4],
  [-249.3, 177.7],
  [-250.4, 166.1],
  [-249.2, 154.6],
  [-248.3, 142.9],
  [-248, 131.1],
  [-247.9, 119.4],
  [-247.5, 107.7],
  [-247.5, 95.9],
  [-247.4, 83.9],
  [-246.9, 72],
  [-246.9, 60],
  [-247.4, 48.1],
  [-247.5, 36],
  [-247.5, 24],
  [-247.5, 11.9],
  [-247.2, 0.1],
  [-247.5, -11.9],
  [-247.5, -24],
  [-247.5, -36],
  [-247.6, -48.1],
  [-248.1, -59.7],
  [-247.5, -71.5],
  [-247.6, -83.3],
  [-248, -95],
  [-248, -106.7],
  [-248, -118.3],
  [-248.1, -129.9],
  [-247.9, -141.1],
  [-244.5, -152.3],
  [-240.8, -163.5],
  [-236.9, -175],
  [-232.7, -186.5],
  [-223.9, -193.2],
  [-211.7, -194.6],
  [-199.6, -195],
  [-187.4, -195.5],
  [-175.1, -195.5],
  [-163.8, -191.1],
  [-151.3, -187.3],
  [-140.6, -181.2],
  [-135.2, -169.3],
  [-130.3, -156.7],
  [-126.6, -144.9],
  [-126, -132.7],
  [-124.8, -120.9],
  [-124, -109.2],
  [-123.2, -97.7],
  [-122.6, -86.2],
  [-121.8, -74.8],
  [-121.2, -63.2],
  [-120.5, -51.6],
  [-119.8, -39.7],
  [-119, -27.8],
  [-118.3, -15.8],
  [-117.6, -3.9],
]
export const COURSE: ReadonlyArray<Point> = ROAD.map(([x, z]) => ({ x, z }))

export const SIDES: ReadonlyArray<Colour> = ['red', 'blue']
const BEHIND_LINE_M = 9
export const GRID: Record<Colour, Pose> = {
  red: { ...fromCar(LINE, 1.6, -BEHIND_LINE_M), turn: LINE.turn },
  blue: { ...fromCar(LINE, -1.6, -BEHIND_LINE_M), turn: LINE.turn },
}
export const LOT: Record<Colour, Pose> = {
  red: { ...fromCar(LINE, 6.9, -6.5), turn: LINE.turn },
  blue: { ...fromCar(LINE, 6.9, -12.5), turn: LINE.turn },
}
export const ARRIVAL = {
  ...fromCar(LINE, 9.6, -9.5),
  turn: LINE.turn - Math.PI / 2,
}

export const POSTS = { left: 5.2, right: -4.7 }
const POST_THICK_M = 0.3
export const BLOCKS: ReadonlyArray<Block> = Object.values(POSTS).map(
  (left) => ({
    ...fromCar(LINE, left, 0),
    w: POST_THICK_M,
    d: POST_THICK_M,
  }),
)

const REACHED_WITHIN_M = 11
const away = (one: Point, other: Point) =>
  Math.hypot(one.x - other.x, one.z - other.z)

export type Lap = { passed: number; isOver: boolean }
export const newLap = (): Lap => ({ passed: 0, isOver: false })

export function drove(lap: Lap, at: Point) {
  while (
    lap.passed < COURSE.length &&
    away(at, COURSE[lap.passed]) < REACHED_WITHIN_M
  )
    lap.passed++
  const ahead =
    (at.x - LINE.x) * Math.sin(LINE.turn) +
    (at.z - LINE.z) * Math.cos(LINE.turn)
  if (lap.passed === COURSE.length && ahead >= 0) lap.isOver = true
}

const MISSED_AT_MOST = 12
export function sawDrive(lap: Lap, at: Point) {
  const ahead = COURSE.slice(lap.passed, lap.passed + MISSED_AT_MOST)
  const reached = ahead
    .map((point) => away(at, point) < REACHED_WITHIN_M)
    .lastIndexOf(true)
  if (reached > 0) lap.passed += reached
  drove(lap, at)
}

const nextOf = ({ passed }: Lap) => COURSE[passed] ?? LINE

export const isAheadOf = (
  mine: Lap & { at: Point },
  theirs: Lap & { at: Point },
) => {
  if (mine.isOver !== theirs.isOver) return mine.isOver
  if (mine.passed !== theirs.passed) return mine.passed > theirs.passed
  return away(mine.at, nextOf(mine)) <= away(theirs.at, nextOf(theirs))
}

const headed = (from: Point, to: Point) =>
  Math.atan2(to.x - from.x, to.z - from.z)

export function arrowsFrom({ passed }: Lap, count: number): Array<Pose> {
  return COURSE.slice(passed, passed + count).map((point, index) => ({
    ...point,
    turn: headed(point, COURSE[passed + index + 1] ?? LINE),
  }))
}

export function backOnRoad({ passed }: Lap): Pose {
  const from = COURSE[passed - 1] ?? LINE
  return {
    x: from.x,
    z: from.z,
    turn: headed(from, nextOf({ passed, isOver: false })),
  }
}
