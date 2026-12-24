import type { Block, Level } from '../../world/levels'
import type { Whose } from '../../world/touch'

export const THREAD = 'thread'

type Stand = { x: number; z: number; turn: number }
type Point = { x: number; y: number; z: number }

export const HAND_FROM_FEET = { side: 0.3, y: 0.92, z: 0.3 } as const

export const THREAD_LENGTH_M = 2.5
const PIECES = 26
const PIECE = THREAD_LENGTH_M / PIECES
const LYING_HEIGHT_M = 0.012
const GRAVITY = 9.8
const SPEED_KEPT = 0.97
const FLOOR = 0.55
const FRAME = 1 / 60
const MAX_FRAMES_CAUGHT_UP = 5
const ROUNDS = 12
const GOES_ROUND_FURNITURE_BELOW_M = 0.35
const PULL_ON_THREAD = { share: 0.4, takes: 0.6 }

export const thread: {
  whose: Whose | null
  holder: () => Stand | null
  hasCalled: boolean
  points: Array<Point>
  held: Point | null
  catches: number
  pulled: number
} = {
  whose: null,
  holder: () => null,
  hasCalled: false,
  points: [],
  held: null,
  catches: 0,
  pulled: Infinity,
}

export function pickUp(whose: Whose | null, holder: () => Stand | null) {
  Object.assign(thread, {
    whose,
    holder,
    points: [],
    held: null,
    catches: 0,
    pulled: Infinity,
  })
}

export function pull() {
  thread.held = null
  thread.pulled = 0
}

export const endOf = (): Point | null => thread.points.at(-1) ?? null

export function strain() {
  const [hand] = thread.points
  const { held } = thread
  return hand && held
    ? Math.hypot(held.x - hand.x, held.y - hand.y, held.z - hand.z) /
        THREAD_LENGTH_M
    : 0
}

export const handOf = ({ x, z, turn }: Stand): Point => ({
  x:
    x -
    Math.cos(turn) * HAND_FROM_FEET.side +
    Math.sin(turn) * HAND_FROM_FEET.z,
  y: HAND_FROM_FEET.y,
  z:
    z +
    Math.sin(turn) * HAND_FROM_FEET.side +
    Math.cos(turn) * HAND_FROM_FEET.z,
})

let before: Array<Point> = []
let late = 0

export function drag(
  floor: Pick<Level, 'bounds' | 'blocks'>,
  hand: Point,
  seconds: number,
) {
  const [start] = thread.points
  if (
    !start ||
    Math.hypot(hand.x - start.x, hand.z - start.z) > THREAD_LENGTH_M
  ) {
    thread.held = null
    thread.points = Array.from({ length: PIECES + 1 }, () => ({ ...hand }))
    before = thread.points.map((point) => ({ ...point }))
    late = 0
  }
  late = Math.min(late + seconds, MAX_FRAMES_CAUGHT_UP * FRAME)
  for (; late >= FRAME; late -= FRAME) frame(floor, hand)
}

function frame(floor: Pick<Level, 'bounds' | 'blocks'>, hand: Point) {
  const { points, held } = thread
  thread.pulled += FRAME
  const share = Math.min(1, thread.pulled / PULL_ON_THREAD.takes)
  const piece = PIECE * (1 - PULL_ON_THREAD.share * Math.sin(share * Math.PI))
  for (const [index, point] of points.entries()) {
    const was = before[index]
    const keeps = point.y <= LYING_HEIGHT_M + 0.002 ? FLOOR : SPEED_KEPT
    const speed = {
      x: (point.x - was.x) * keeps,
      y: (point.y - was.y) * SPEED_KEPT,
      z: (point.z - was.z) * keeps,
    }
    Object.assign(was, point)
    point.x += speed.x
    point.y += speed.y - GRAVITY * FRAME * FRAME
    point.z += speed.z
  }
  for (let round = 0; round < ROUNDS; round++) {
    Object.assign(points[0], hand)
    if (held) Object.assign(points.at(-1)!, held)
    for (let index = 1; index < points.length; index++)
      shorten(points[index - 1], points[index], piece, 0.5)
    for (const point of points) point.y = Math.max(LYING_HEIGHT_M, point.y)
  }
  Object.assign(points[0], hand)
  if (held) Object.assign(points.at(-1)!, held)
  else
    for (let index = 1; index < points.length; index++) {
      const { x, y, z } = points[index]
      shorten(points[index - 1], points[index], piece, 0)
      before[index].x += points[index].x - x
      before[index].y += points[index].y - y
      before[index].z += points[index].z - z
    }
  for (const [index, point] of points.entries())
    if (index > 0 && !(held && index === points.length - 1))
      goRound(floor, point)
}

function shorten(one: Point, other: Point, most: number, gives: number) {
  const x = other.x - one.x
  const y = other.y - one.y
  const z = other.z - one.z
  const away = Math.hypot(x, y, z)
  if (away <= most) return
  const back = (away - most) / away
  one.x += x * back * gives
  one.y += y * back * gives
  one.z += z * back * gives
  other.x -= x * back * (1 - gives)
  other.y -= y * back * (1 - gives)
  other.z -= z * back * (1 - gives)
}

function goRound(
  { bounds, blocks }: Pick<Level, 'bounds' | 'blocks'>,
  point: Point,
) {
  point.x = Math.max(bounds.minX, Math.min(bounds.maxX, point.x))
  point.z = Math.max(bounds.minZ, Math.min(bounds.maxZ, point.z))
  if (point.y > GOES_ROUND_FURNITURE_BELOW_M) return
  for (const block of blocks) leave(block, point)
}

function leave(block: Block, point: Point) {
  const x = point.x - block.x
  const z = point.z - block.z
  const right = block.w / 2 - Math.abs(x)
  const deep = block.d / 2 - Math.abs(z)
  if (right <= 0 || deep <= 0) return
  if (right < deep) point.x += right * (x < 0 ? -1 : 1)
  else point.z += deep * (z < 0 ? -1 : 1)
}
