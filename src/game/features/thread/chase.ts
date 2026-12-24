import type { Level } from '../../world/levels'
import { isClear, isFree } from '../../world/path.ts'
import type { Point } from '../../world/path'
import { endOf, strain, thread } from './thread.ts'

export const HUNTING_SPEED_TIMES = 2.6
const LEAPS_FROM_M = 0.75
const CROUCHES_S = 0.55
const FLIES = 0.34
const HIGH = 0.2
const CAUGHT_WITHIN_M = 0.34
const PAWS_SHARE_OF_REACH = 0.62
const SLIPS_AT_STRAIN = 0.98
const CHEWS = 6
const NOTICES_MOVE_FROM_M = 0.18
const LOOKS_FOR_NEW_WAY_EVERY_S = 0.35
const FURTHER = 0.25
const OUT_OF_REACH_ABOVE_M = 0.25

type Phase = 'after' | 'crouch' | 'leap' | 'has' | 'watches'
type Hunt = {
  phase: Phase
  since: number
  from: Point
  to: Point
  still: Point
  goal: Point | null
  looked: number
}

const calm = (): Hunt => ({
  phase: 'after',
  since: 0,
  from: { x: 0, z: 0 },
  to: { x: 0, z: 0 },
  still: { x: 0, z: 0 },
  goal: null,
  looked: Infinity,
})
let hunt = calm()

export function giveUp() {
  if (hunt.phase === 'has') thread.held = null
  if (hunt.goal || hunt.phase !== 'after') hunt = calm()
}

const go = (phase: Phase) => {
  hunt.phase = phase
  hunt.since = 0
}

export type Hunting =
  | { runs: Point }
  | {
      at: Point & { y: number }
      turn: number
      does: 'crouch' | 'leap' | 'has' | 'watches'
    }

const ways = (from: Point, to: Point) =>
  Math.hypot(to.x - from.x, to.z - from.z)

export function chase(
  floor: Pick<Level, 'bounds' | 'blocks'>,
  pet: Point & { turn: number },
  {
    radius,
    reach,
    isTaken,
  }: { radius: number; reach: number; isTaken: (at: Point) => boolean },
  seconds: number,
): Hunting | null {
  const end = endOf()
  if (!end) return null
  hunt.since += seconds
  hunt.looked += seconds
  const paws = reach * PAWS_SHARE_OF_REACH
  const away = ways(pet, end)
  const turn = away > 0.05 ? Math.atan2(end.x - pet.x, end.z - pet.z) : pet.turn
  const here = { x: pet.x, y: 0, z: pet.z }

  if (hunt.phase === 'has') {
    if (!thread.held) go('after')
    else if (strain() > SLIPS_AT_STRAIN) {
      thread.held = null
      go('after')
    } else if (hunt.since > CHEWS) {
      thread.held = null
      hunt.still = { x: end.x, z: end.z }
      go('watches')
    }
    return { at: here, turn, does: 'has' }
  }
  if (hunt.phase === 'watches') {
    if (ways(hunt.still, end) > NOTICES_MOVE_FROM_M) go('after')
    return { at: here, turn, does: 'watches' }
  }
  if (hunt.phase === 'leap') {
    const share = Math.min(1, hunt.since / FLIES)
    const at = {
      x: hunt.from.x + (hunt.to.x - hunt.from.x) * share,
      y: Math.sin(share * Math.PI) * HIGH,
      z: hunt.from.z + (hunt.to.z - hunt.from.z) * share,
    }
    if (share === 1) {
      const isIn =
        Math.abs(ways(at, end) - paws) < CAUGHT_WITHIN_M &&
        end.y < OUT_OF_REACH_ABOVE_M
      if (isIn) {
        thread.held = { ...end, y: 0.02 }
        thread.catches++
      }
      go(isIn ? 'has' : 'after')
    }
    return { at, turn, does: 'leap' }
  }

  const lands =
    away > 0.05
      ? {
          x: end.x - ((end.x - pet.x) / away) * paws,
          z: end.z - ((end.z - pet.z) / away) * paws,
        }
      : here
  const isRoom =
    ways(pet, lands) < LEAPS_FROM_M &&
    isFree(floor, lands, radius) &&
    isClear(floor, pet, lands, radius) &&
    !isTaken(lands)
  const isNear = Math.abs(away - paws) < CAUGHT_WITHIN_M
  const canLeap = end.y < OUT_OF_REACH_ABOVE_M && (isRoom || isNear)
  if (hunt.phase === 'crouch') {
    if (!canLeap) go('after')
    else if (hunt.since > CROUCHES_S) {
      hunt.from = { x: pet.x, z: pet.z }
      hunt.to = isRoom ? { x: lands.x, z: lands.z } : hunt.from
      go('leap')
    }
    return { at: here, turn, does: 'crouch' }
  }
  if (canLeap) {
    hunt.goal = null
    go('crouch')
    return { at: here, turn, does: 'crouch' }
  }
  const isOld =
    !hunt.goal ||
    (hunt.looked > LOOKS_FOR_NEW_WAY_EVERY_S && ways(hunt.goal, end) > FURTHER)
  if (isOld) {
    hunt.goal = { x: end.x, z: end.z }
    hunt.looked = 0
  }
  return { runs: hunt.goal! }
}
