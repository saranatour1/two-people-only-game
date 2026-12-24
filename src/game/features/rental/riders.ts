import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three'
import type { Parking as Pose } from '../../../../convex/lib/driving'
import { isKind } from '../../../../convex/lib/rental'
import type { Kind } from '../../../../convex/lib/rental'
import { frameTime } from '../../clock'
import { mover } from '../../world/walker'
import type { Neighbour } from '../../world/stage'
import { newSeen } from '../driving/seen'
import type { Grips } from '../driving/wheel'
import { RIDES, bendOf } from './roll'
import type { Rolling } from './roll'
import { DECK_HEIGHT_M, FRAMES } from './shape'

/** What you ride yourself. It changes every frame, so it is not state. */
export const own: Rolling & { id: string } = {
  id: '',
  x: 0,
  z: 0,
  turn: 0,
  speed: 0,
  steer: 0,
}

/** What moves on a rider and what they ride. Angles are in radians. */
export type Motion = {
  steer: number
  /** To the left, into the bend. */
  lean: number
  /** How quickly the lean changes. */
  leaning: number
  /** How far the wheels and the pedals have gone round. */
  rolled: number
  crank: number
  /** From 0 to 1: how much they pedal, and how far a foot is on the ground. */
  pedals: number
  foot: number
  /** How much the speed changes, in metres a second, each second. */
  push: number
}
const still = (): Motion => ({
  steer: 0,
  lean: 0,
  leaning: 0,
  rolled: 0,
  crank: 0.6,
  pedals: 0,
  foot: 1,
  push: 0,
})

export type Rider = {
  kind: Kind
  pose: Pose & { speed: number }
  motion: Motion
  /** From the middle of it, on the ground, into the world. */
  place: Matrix4
}
type Known = Rider & {
  seen: ReturnType<typeof newSeen>
  at: number
  grips: Grips
  feet: Feet
  sees: Vector3
}
export type Feet = Record<'L' | 'R', { at: Vector3; pitch: number }>

/** Where everybody else is this very frame, by who they are. */
const others = new Map<string, () => Neighbour['spot'] | null>()
const known = new Map<string, Known>()
/** Whoever was out of sight for longer starts anew. */
const FORGETS_MS = 1_000
/** Where they got off, until they ride again. */
const left = new Map<string, Pose & { kind: Kind }>()
/** Where somebody was when they got off one of these, as far as you saw it. */
export function lastSeen(who: string, kind: Kind): Pose | null {
  const one = left.get(who)
  return one?.kind === kind ? { x: one.x, z: one.z, turn: one.turn } : null
}

/** Hears who else is about. `partner` is one of them. */
export function follow(who: string, now: () => Neighbour['spot'] | null) {
  others.set(who, now)
  return () => {
    if (others.get(who) === now) others.delete(who)
  }
}

const newHand = () => ({
  at: new Vector3(),
  out: new Vector3(),
  fingers: new Vector3(),
  reach: 1,
})
const newFoot = () => ({ at: new Vector3(), pitch: 0 })

const GRAVITY = 9.8
const STEEPEST = 0.42
/** How quickly they lean over, like something with a little swing in it. */
const LEAN_SPRING = { stiff: 11, damped: 0.8 }
/** How far it tips to the side of the foot that is down. */
const STANDING_TILT = 0.075
/** Metres for one round of the pedals. A motor helps, so nobody has to hurry. */
const PEDAL_ROUND_M = 6.2
/** Slower than this a foot comes down, in metres a second. */
const FOOT_DOWN_BELOW_SPEED = 0.55

function newKnown(kind: Kind, pose: Pose): Known {
  return {
    kind,
    pose: { ...pose, speed: 0 },
    motion: still(),
    place: new Matrix4(),
    seen: newSeen(pose),
    at: -Infinity,
    grips: { L: newHand(), R: newHand() },
    feet: { L: newFoot(), R: newFoot() },
    sees: new Vector3(),
  }
}

/**
 * Somebody on wheels in this frame, or null. `you` is yourself. The same for
 * everybody who asks in one frame, so that hands and handlebars stay together.
 */
export function riderOf(who: string): Rider | null {
  return find(who)
}

function find(who: string): Known | null {
  const now = frameTime()
  const isYou = who === 'you'
  const spot = isYou ? null : (others.get(who)?.() ?? null)
  const move = isYou ? mover.doing?.id : spot?.gesture?.id
  if (!isKind(move) || (!isYou && spot?.place !== 'town')) {
    known.delete(who)
    return null
  }
  let one = known.get(who)
  if (one?.kind !== move || now - one.at > FORGETS_MS) {
    one = newKnown(move, isYou ? own : spot!)
    known.set(who, one)
  }
  if (one.at === now) return one
  const seconds = Math.min(0.1, Math.max(0, (now - one.at) / 1_000)) || 0
  const isFirst = one.at === -Infinity
  one.at = now
  const before = one.pose
  one.pose = isYou
    ? { x: own.x, z: own.z, turn: own.turn, speed: own.speed }
    : one.seen.at(now, () => spot)
  if (!isFirst && seconds > 0) goOn(one, before, isYou, seconds)
  settle(one)
  const { x, z, turn } = one.pose
  left.set(who, { kind: one.kind, x, z, turn })
  return one
}

/** Goes on with what moves on it, for one frame. */
function goOn(
  one: Known,
  before: Known['pose'],
  isYou: boolean,
  seconds: number,
) {
  const { kind, pose, motion } = one
  const { speed } = pose
  const metres = speed * seconds
  const turned = Math.atan2(
    Math.sin(pose.turn - before.turn),
    Math.cos(pose.turn - before.turn),
  )
  motion.rolled += metres / FRAMES[kind].wheel
  motion.push = MathUtils.damp(
    motion.push,
    MathUtils.clamp((speed - before.speed) / seconds, -9, 9),
    10,
    seconds,
  )
  const goal = isYou
    ? own.steer
    : Math.abs(speed) > 0.4
      ? MathUtils.clamp(
          Math.atan((turned / metres) * RIDES[kind].base),
          -0.7,
          0.7,
        )
      : 0
  motion.steer = MathUtils.damp(motion.steer, goal, isYou ? 30 : 8, seconds)

  const pushes = speed ** 2 * bendOf(kind, motion.steer)
  const slow = Math.abs(speed) < FOOT_DOWN_BELOW_SPEED
  motion.foot = MathUtils.damp(motion.foot, slow ? 1 : 0, slow ? 9 : 7, seconds)
  const leans =
    MathUtils.clamp(Math.atan(pushes / GRAVITY), -STEEPEST, STEEPEST) +
    STANDING_TILT * motion.foot
  // In small steps, or a slow computer would throw it over.
  const parts = Math.ceil(seconds / 0.012)
  for (let i = 0; i < parts; i++) {
    const time = seconds / parts
    const { stiff, damped } = LEAN_SPRING
    motion.leaning +=
      (stiff ** 2 * (leans - motion.lean) -
        2 * damped * stiff * motion.leaning) *
      time
    motion.lean += motion.leaning * time
  }
  // Nobody pedals while they brake or roll to a stop.
  const works = speed > FOOT_DOWN_BELOW_SPEED && motion.push > -0.55
  motion.pedals = MathUtils.damp(motion.pedals, works ? 1 : 0, 7, seconds)
  motion.crank +=
    (Math.max(0, metres) / PEDAL_ROUND_M) * Math.PI * 2 * motion.pedals
  if (motion.foot > 0.2) {
    // Ready to push off: the right pedal is up in front.
    const ready = Math.round((motion.crank - 0.6) / (Math.PI * 2))
    motion.crank = MathUtils.damp(
      motion.crank,
      ready * Math.PI * 2 + 0.6,
      6 * motion.foot,
      seconds,
    )
  }
}

/** Half of how wide a sole is apart from the other one, and how it stands. */
const SOLE_ON_GROUND = { side: 0.2, ahead: 0.02 }
/** On the deck: the left foot in front, and the right one behind it. */
const ON_DECK = {
  L: { side: 0.03, ahead: 0.09 },
  R: { side: -0.035, ahead: -0.16 },
}
/** Where a body is on each of them, in metres above the ground and ahead. */
const BODY: Record<Kind, { up: number; ahead: number; stoop: number }> = {
  'e-bike': { up: 0.19, ahead: -0.2, stoop: 0.1 },
  'e-scooter': { up: DECK_HEIGHT_M - 0.02, ahead: -0.05, stoop: 0.05 },
}

const turn = new Quaternion()
const upright = new Quaternion()
const roll = new Quaternion()
const position = new Vector3()
const ONE = new Vector3(1, 1, 1)
const UP = new Vector3(0, 1, 0)
const AHEAD = new Vector3(0, 0, 1)
const swing = new Matrix4()
const over = new Matrix4()
const axis = new Vector3()
const down = new Vector3()

/** How the handlebars and the front wheel stand, seen from the frame. */
export function forkTurn(kind: Kind, steer: number, into: Matrix4) {
  const { head, rake } = FRAMES[kind]
  axis.set(0, Math.cos(rake), -Math.sin(rake))
  return into
    .makeTranslation(...head)
    .multiply(swing.makeRotationAxis(axis, steer))
    .multiply(over.makeTranslation(-head[0], -head[1], -head[2]))
}

/** Where a pedal is, seen from the frame. The right one is half a round ahead. */
export function pedalAt(crank: number, side: 'L' | 'R', into: Vector3) {
  const { at, long, side: aside } = FRAMES['e-bike'].crank!
  const way = side === 'L' ? 1 : -1
  // Forward over the top.
  return into.set(
    way * aside,
    at[1] + way * Math.cos(crank + Math.PI) * long,
    at[2] + way * Math.sin(crank + Math.PI) * long,
  )
}

const fork = new Matrix4()
function settle(one: Known) {
  const { kind, pose, motion, place, grips, feet, sees } = one
  upright.setFromAxisAngle(UP, pose.turn)
  // Leaning to the left is a turn the other way round the axis that goes ahead.
  roll.setFromAxisAngle(AHEAD, -motion.lean)
  turn.copy(upright).multiply(roll)
  place.compose(position.set(pose.x, 0, pose.z), turn, ONE)

  const { grip } = FRAMES[kind]
  forkTurn(kind, motion.steer, fork).premultiply(place)
  for (const side of ['L', 'R'] as const) {
    const way = side === 'L' ? 1 : -1
    const hand = grips[side]
    hand.at.set(way * grip[0], grip[1] + 0.016, grip[2]).applyMatrix4(fork)
    // From above and behind, around the grip.
    hand.out.set(0, 0.9, -0.45).normalize().transformDirection(fork)
    hand.fingers.set(way * -0.12, 0.3, 0.8).transformDirection(fork)

    const foot = feet[side]
    if (kind === 'e-bike') {
      pedalAt(motion.crank, side, foot.at)
      foot.at.y += 0.01
      foot.pitch =
        0.12 + 0.16 * Math.sin(motion.crank + (way > 0 ? 0 : Math.PI))
    } else {
      const { side: aside, ahead } = ON_DECK[side]
      foot.at.set(aside, DECK_HEIGHT_M, ahead)
      foot.pitch = 0
    }
    foot.at.applyMatrix4(place)
    if (side === 'L' && motion.foot > 0.001) {
      down.set(
        SOLE_ON_GROUND.side,
        0,
        SOLE_ON_GROUND.ahead + BODY[kind].ahead + 0.1,
      )
      down.applyQuaternion(upright).add(position)
      // In a small arch, and not through the frame.
      const lifted = 0.06 * Math.sin(Math.PI * motion.foot)
      foot.at.lerp(down, motion.foot)
      foot.at.y += lifted
      foot.pitch *= 1 - motion.foot
    }
  }
  const ahead = 9
  const bend = pose.turn + motion.steer * 1.1
  sees.set(
    pose.x + Math.sin(bend) * ahead,
    0.7,
    pose.z + Math.cos(bend) * ahead,
  )
}

const hips = new Vector3()
/** What the body of somebody on wheels does, or nothing if they are on foot. */
export function mounted(who: string) {
  const one = find(who)
  if (!one) return null
  const { kind, pose, motion, place, grips, feet, sees } = one
  const { up, ahead, stoop } = BODY[kind]
  // A bump or a push goes through soft knees.
  const gives =
    kind === 'e-scooter' ? 0.012 * Math.min(1, Math.abs(motion.push) / 5) : 0
  // They come down a little to reach the ground.
  const sinks = kind === 'e-bike' ? 0.13 * motion.foot : 0
  hips.set(0, up - gives - sinks, ahead).applyMatrix4(place)
  return {
    x: hips.x,
    z: hips.z,
    floor: hips.y,
    turn: pose.turn,
    lean: { pitch: 0, roll: -motion.lean },
    speed: 0,
    grips,
    feet,
    sees,
    // Into the wind, and more so while they get up to speed.
    stoop:
      stoop +
      0.012 * Math.min(9, Math.abs(pose.speed)) +
      0.02 * MathUtils.clamp(motion.push, -3, 4),
  }
}
