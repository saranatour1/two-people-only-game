import type { Block, Level } from '../../world/levels'
import type { Whose } from '../../world/touch'

/** What you carry while you hold it, as your partner's browser hears it. */
export const THREAD = 'thread'

type Stand = { x: number; z: number; turn: number }
type Point = { x: number; y: number; z: number }

/** Where the right hand has it, from between the feet, in metres. */
export const HAND_FROM_FEET = { side: 0.3, y: 0.92, z: 0.3 } as const

/** How long it is from the hand to its end, in metres. */
export const THREAD_LENGTH_M = 2.5
const PIECES = 26
const PIECE = THREAD_LENGTH_M / PIECES
/** Half of how thick it is, which is how high it lies. */
const LYING_HEIGHT_M = 0.012
const GRAVITY = 9.8
/** What the air leaves of its speed in a frame, and what the floor does. */
const SPEED_KEPT = 0.97
const FLOOR = 0.55
const FRAME = 1 / 60
/** After a pause it does not catch up for longer than this, in frames. */
const MAX_FRAMES_CAUGHT_UP = 5
const ROUNDS = 12
/** Lower than this it goes round the furniture, and not over it. */
const GOES_ROUND_FURNITURE_BELOW_M = 0.35
/** How much of it a pull takes in, and for how long, in seconds. */
const PULL_ON_THREAD = { share: 0.4, takes: 0.6 }

/**
 * The thread in the flat. The pet, the hands and the scene read it on every
 * frame, so it lives outside React like `walker`. Each browser works it out for
 * itself, from where whoever holds it walks.
 */
export const thread: {
  /** Who has the ball. Null while it lies on the table. */
  whose: Whose | null
  /** Where they are right now. */
  holder: () => Stand | null
  /** They have called the pet, which is no reason for it to stop playing. */
  hasCalled: boolean
  /** From the hand to the loose end. Empty until it has been drawn. */
  points: Array<Point>
  /** Where the pet has the end under its paws. */
  held: Point | null
  /** How often it has caught it since somebody took the ball. */
  catches: number
  /** Seconds since somebody last pulled. */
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

/** Somebody else has it now, or nobody. */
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

/** Pulls it out from under its paws. */
export function pull() {
  thread.held = null
  thread.pulled = 0
}

/** The loose end, once there is one. */
export const endOf = (): Point | null => thread.points.at(-1) ?? null

/** How far it is stretched, from 0 to 1. Above that it has to slip. */
export function strain() {
  const [hand] = thread.points
  const { held } = thread
  return hand && held
    ? Math.hypot(held.x - hand.x, held.y - hand.y, held.z - hand.z) /
        THREAD_LENGTH_M
    : 0
}

/** The hand that has it, in the room. */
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

/** Where each point was a frame ago, which is how fast it goes. */
let before: Array<Point> = []
let late = 0

/** Lets it fall, and drags it after the hand. */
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
    // All of it is still in the hand, and falls out of there. The same when
    // they were put somewhere else, or it would fly after them.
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
  // What is still too long follows the hand. That is no speed, or it would whip.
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

/** Brings two points together that are further apart than the piece between. */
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

/** Out of the furniture on the shortest way, and never through a wall. */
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
