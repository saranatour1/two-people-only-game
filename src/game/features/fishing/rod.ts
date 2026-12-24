import { MathUtils, Vector3 } from 'three'
import type { MoveId } from '../moves/moves'
import type { Grips } from '../driving/wheel'
import type { Phase } from './line.ts'

/** What somebody with a rod does. Their partner's browser is told the same. */
const MOVES = ['fish-rod', 'fish-back', 'fish', 'fish-reel'] as const
export type RodMove = (typeof MOVES)[number]
/** Holding up what they caught. */
export const SHOWS = 'fish-show'

export const hasRod = (id: string | undefined): id is RodMove =>
  MOVES.some((move) => move === id)
/** Whether somebody stands at the water to fish, with or without the rod. */
export const isFishing = (id: string | undefined) => hasRod(id) || id === SHOWS

export const moveFor = ({ is }: Phase): MoveId =>
  is === 'ready'
    ? 'fish-rod'
    : is === 'swing'
      ? 'fish-back'
      : is === 'fight'
        ? 'fish-reel'
        : is === 'landed'
          ? SHOWS
          : 'fish'

/** In metres. */
export const ROD_LENGTH_M = 2.7
/** Where the lower hand is, and the upper one at the reel, from its end. */
const HANDS_ON_ROD_M = { low: 0.12, high: 0.36 }
const HELD = { ahead: 0.31, right: 0.1, up: 0.55 }

export type Rod = {
  /** How steep it is, in radians. */
  up: number
  /** How far the fish has pulled it to the left, in radians. */
  aside: number
  /** From 0 for straight to 1 for nearly breaking. */
  bend: number
  /** From the end in the hands to the tip. */
  points: ReadonlyArray<Vector3>
  grips: Grips
  sees: Vector3
}

const newHand = () => ({
  at: new Vector3(),
  out: new Vector3(),
  fingers: new Vector3(),
  reach: 1,
})
const PIECES = 14
export const newRod = (): Rod => ({
  up: 0.6,
  aside: 0,
  bend: 0,
  points: Array.from({ length: PIECES + 1 }, () => new Vector3()),
  grips: { L: newHand(), R: newHand() },
  sees: new Vector3(),
})

/** By who holds them: `you`, `partner`, or the id of a neighbour. */
export const rods = new Map<string, Rod>()

/** What the body does for it. Nothing until the rod has been drawn once. */
export function holding(who: string, move: string | undefined) {
  if (!hasRod(move)) return null
  const rod = rods.get(who)
  return rod ? { grips: rod.grips, sees: rod.sees } : null
}

const way = new Vector3()
const over = new Vector3()

/** Puts the rod and the hands on it where they belong. */
export function pose(rod: Rod, at: { x: number; z: number; turn: number }) {
  const turn = at.turn + rod.aside
  const [sin, cos] = [Math.sin(turn), Math.cos(turn)]
  // Over the shoulder the hands go up with it, and out past the head.
  const back = MathUtils.smoothstep(rod.up, 0.9, 2)
  const ahead = HELD.ahead - 0.12 * back
  const right = HELD.right + 0.34 * back
  let point = rod.points[0].set(
    at.x + Math.sin(at.turn) * ahead - Math.cos(at.turn) * right,
    HELD.up + 0.18 * back,
    at.z + Math.cos(at.turn) * ahead + Math.sin(at.turn) * right,
  )
  for (let piece = 1; piece <= PIECES; piece++) {
    const share = piece / PIECES
    // The thin end gives way first.
    const steep = rod.up - rod.bend * 1.5 * share ** 2.2
    const long = ROD_LENGTH_M / PIECES
    way.set(sin * Math.cos(steep), Math.sin(steep), cos * Math.cos(steep))
    point = rod.points[piece].copy(point).addScaledVector(way, long)
  }
  way.subVectors(rod.points[1], rod.points[0]).normalize()
  over.set(-sin * way.y, Math.hypot(way.x, way.z), -cos * way.y)
  for (const [side, far] of [
    ['R', HANDS_ON_ROD_M.low],
    ['L', HANDS_ON_ROD_M.high],
  ] as const) {
    const hand = rod.grips[side]
    const left = side === 'L' ? 1 : -1
    hand.out.set(cos * left, 0, -sin * left).addScaledVector(over, 0.5)
    hand.out.normalize()
    hand.at
      .copy(rod.points[0])
      .addScaledVector(way, far)
      .addScaledVector(hand.out, 0.03)
    hand.fingers.copy(way).addScaledVector(over, 0.7)
  }
}
