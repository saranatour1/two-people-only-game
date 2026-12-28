import { CROUCH, moveOf } from './moves.ts'
import type { Doing, MoveId, Signal } from './moves.ts'

export type Pace = { walk: number; run: number }
export const INDOORS: Pace = { walk: 2.3, run: 4.2 }
export const OUTDOORS: Pace = { walk: 2.5, run: 5.8 }
const CROUCHED = 1.2

const DODGES = { time: 0.8, speed: 4 }
const HOP = { time: 0.5, speed: 3 }
const JUMP = { time: 0.8 }
const TOE = { time: 1.9 }
export const SPEED_CHANGE_RATE = 14

type Way = { x: number; z: number }

export type Mover = {
  speed: number
  running: boolean
  crouching: boolean
  handsFull: boolean
  doing: Doing | null
  latest: Doing | null
  way: Way
  busy: number
  thrown: { way: Way; speed: number } | null
  count: number
}

export const newMover = (): Mover => ({
  speed: 0,
  running: false,
  crouching: false,
  handsFull: false,
  doing: null,
  latest: null,
  way: { x: 0, z: 1 },
  busy: 0,
  thrown: null,
  count: 0,
})

function begin(mover: Mover, id: MoveId) {
  mover.count = Math.max(mover.count + 1, Date.now())
  mover.doing = mover.latest = { id, count: mover.count }
}

export function gesture(mover: Mover, id: MoveId) {
  if (mover.busy > 0) return
  if (mover.doing?.id === id && moveOf(id).loops) mover.doing = null
  else begin(mover, id)
}

export function hold(mover: Mover, id: MoveId | null) {
  if (mover.busy > 0 || mover.doing?.id === id) return
  if (id) begin(mover, id)
  else mover.doing = null
}

export function again(mover: Mover) {
  if (mover.doing) begin(mover, mover.doing.id)
}

export function jump(mover: Mover) {
  if (mover.busy > 0) return
  mover.busy = JUMP.time
  begin(mover, 'jump')
}

export function dodge(
  mover: Mover,
  { going, turn }: { going: Way | null; turn: number },
) {
  if (mover.busy > 0) return
  const rolls = going !== null && !mover.handsFull
  const { time, speed } = rolls ? DODGES : HOP
  mover.busy = time
  mover.thrown = {
    way: going ?? { x: -Math.sin(turn), z: -Math.cos(turn) },
    speed: rolls ? Math.max(speed, mover.speed) : speed,
  }
  begin(mover, rolls ? 'roll' : 'hop')
}

export function stubToe(mover: Mover) {
  if (mover.busy > 0) return
  mover.busy = TOE.time
  mover.thrown = { way: mover.way, speed: 0 }
  begin(mover, 'toe')
}

export function stop(mover: Mover) {
  mover.speed = 0
  mover.busy = 0
  mover.thrown = null
  mover.doing = mover.latest = null
}

export function advance(
  mover: Mover,
  wanted: Way | null,
  pace: Pace,
  seconds: number,
): { way: Way; distance: number; turn: number | null; goal: number | null } {
  if (mover.busy > 0) {
    const left = Math.min(seconds, mover.busy)
    mover.busy = Math.max(0, mover.busy - seconds)
    if (mover.thrown) {
      const { way, speed } = mover.thrown
      mover.speed = speed
      const turns = mover.doing?.id === 'roll'
      if (!mover.busy) mover.thrown = mover.doing = null
      return {
        way,
        distance: speed * left,
        turn: turns ? Math.atan2(way.x, way.z) : null,
        goal: null,
      }
    }
    if (!mover.busy) mover.doing = null
  } else if (
    mover.crouching ||
    (wanted && mover.doing && !moveOf(mover.doing.id).walks)
  )
    mover.doing = null

  const goal = !wanted
    ? 0
    : mover.crouching
      ? CROUCHED
      : mover.running
        ? pace.run
        : pace.walk
  if (wanted)
    mover.speed *= (1 + wanted.x * mover.way.x + wanted.z * mover.way.z) / 2
  mover.speed +=
    (goal - mover.speed) * (1 - Math.exp(-SPEED_CHANGE_RATE * seconds))
  if (!goal && mover.speed < 0.05) mover.speed = 0
  if (wanted) mover.way = wanted
  return {
    way: mover.way,
    distance: mover.speed * seconds,
    turn: wanted ? Math.atan2(wanted.x, wanted.z) : null,
    goal,
  }
}

export function signalOf(
  { doing, latest, crouching }: Mover,
  told = Infinity,
): Signal | undefined {
  if (doing) return doing
  if (latest && latest.count > told && !moveOf(latest.id).loops) return latest
  return crouching ? { id: CROUCH, count: 0 } : undefined
}

export function follow(
  shown: { x: number; z: number; turn: number; speed: number },
  target: { x: number; z: number; turn: number },
  seconds: number,
  pull = 7,
) {
  const x = target.x - shown.x
  const z = target.z - shown.z
  const distance = Math.hypot(x, z)
  shown.turn = target.turn
  if (!(distance <= 5)) {
    shown.x = target.x
    shown.z = target.z
    shown.speed = 0
    return
  }
  const share = 1 - Math.exp(-pull * seconds)
  shown.x += x * share
  shown.z += z * share
  const now = seconds > 0 ? (distance * share) / seconds : 0
  shown.speed += (now - shown.speed) * (1 - Math.exp(-8 * seconds))
  if (shown.speed < 0.15 && distance < 0.05) shown.speed = 0
}
