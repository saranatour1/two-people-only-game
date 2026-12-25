import { SPEED_CHANGE_RATE } from './features/moves/movement.ts'
import type { Place } from './world/levels.ts'

export type Spot = {
  place: Place
  x: number
  z: number
  turn: number
  carrying: string | null
  gesture?: { id: string; count: number }
}

export type Going = { at: number; x: number; z: number; turn: number }
export type Aim = { x: number; z: number; ahead: { x: number; z: number } }
export type Step = { spot: Spot; going: Going }
type Way = { x: number; z: number }
type Where = Pick<Spot, 'place' | 'x' | 'z' | 'turn'>

export const STEP_TRUSTED_FOR_MS = 4_000
export const TELL_AGAIN_AFTER_MS = 3_500
const SPEED_MEASURED_OVER_MS = 45
const ALLOWED_ERROR_PER_SPEED = 0.02
const ALLOWED_ERROR_STANDING_M = 0.04
const WHO_HAS_TO_KNOW = {
  close: { isSeen: true, gap: 100, off: 0.1, turned: 0.3 },
  passing: { isSeen: true, gap: 500, off: 0.3, turned: 0.5 },
  led: { isSeen: false, gap: 2_000, off: 1, turned: Infinity },
  relayed: { isSeen: false, gap: 2_000, off: 1, turned: Infinity },
  apart: { isSeen: false, gap: 3_000, off: 2, turned: Infinity },
  alone: { isSeen: false, gap: Infinity, off: 0, turned: 0 },
} as const
export type Audience = keyof typeof WHO_HAS_TO_KNOW
const ARRIVED_AFTER_MS = 400
const ALLOWED_ERROR_ARRIVED = 0.3

export const closer = (one: Audience, other: Audience): Audience => {
  const order = Object.keys(WHO_HAS_TO_KNOW)
  return order.indexOf(one) < order.indexOf(other) ? one : other
}
const TURNED_AT_ONCE_ABOVE = 6
const STANDS_STILL_BELOW = 0.15
const PUT_THERE_BEYOND_M = 5

const turnTo = (from: number, to: number) =>
  Math.atan2(Math.sin(to - from), Math.cos(to - from))
const speedOf = ({ x, z }: Going) => Math.hypot(x, z)
const away = (a: Way, b: Way) => Math.hypot(a.x - b.x, a.z - b.z)
const isWalk = (from: Where, to: Where) =>
  from.place === to.place && away(from, to) <= PUT_THERE_BEYOND_M

export const isSomewhere = ({ x, z, turn }: Pick<Where, 'x' | 'z' | 'turn'>) =>
  [x, z, turn].every(Number.isFinite)
const isSound = ({ spot, going }: Step) =>
  isSomewhere(spot) && isSomewhere(going)

const round = (value: number) => Math.round(value * 100) / 100

export function carryOn({ spot, going }: Step, at: number): Spot {
  const seconds =
    Math.min(Math.max(at - going.at, 0), STEP_TRUSTED_FOR_MS) / 1_000
  if (!seconds) return spot
  const half = (going.turn * seconds) / 2
  const [sin, cos] = [Math.sin(half), Math.cos(half)]
  return {
    ...spot,
    x: spot.x + (going.x * cos + going.z * sin) * seconds,
    z: spot.z + (going.z * cos - going.x * sin) * seconds,
    turn: spot.turn + going.turn * seconds,
  }
}

export function newTeller() {
  let told: Step | null = null
  let seen: Array<{ at: number; spot: Spot }> = []
  let wentAt = -Infinity

  function goingOf(spot: Spot, at: number): Going {
    if (seen.length && !isWalk(seen.at(-1)!.spot, spot)) seen = []
    seen.push({ at, spot })
    while (seen.length > 2 && seen[1].at <= at - SPEED_MEASURED_OVER_MS)
      seen.shift()
    const from = seen[0]
    const seconds = (at - from.at) / 1_000
    if (!seconds || seconds > 0.5) return { at, x: 0, z: 0, turn: 0 }
    const spin = turnTo(from.spot.turn, spot.turn) / seconds
    return {
      at,
      x: (spot.x - from.spot.x) / seconds,
      z: (spot.z - from.spot.z) / seconds,
      turn: Math.abs(spin) > TURNED_AT_ONCE_ABOVE ? 0 : round(spin),
    }
  }

  return {
    forget() {
      told = null
    },
    look(
      spot: Spot,
      at: number,
      {
        audience,
        isAsked = false,
        aim = null,
      }: { audience: Audience; isAsked?: boolean; aim?: Aim | null },
    ): Step | null {
      if (!isSomewhere(spot)) return null
      const step = stepOf(spot, goingOf(spot, at), aim)
      if (speedOf(step.going)) wentAt = at
      if (told && isAsked && isSame(told.spot, step.spot)) return null
      if (told && !isAsked && !isNews(told, step, audience, wentAt)) return null
      told = step
      return step
    },
  }
}

function stepOf(spot: Spot, measured: Going, aim: Aim | null): Step {
  const { at, turn } = measured
  const isStraight = !turn && speedOf(measured) > 0
  const { x, z } =
    isStraight && aim
      ? aim
      : speedOf(measured) < STANDS_STILL_BELOW
        ? { x: 0, z: 0 }
        : measured
  return {
    spot: {
      ...spot,
      x: round(spot.x + (isStraight && aim ? aim.ahead.x : 0)),
      z: round(spot.z + (isStraight && aim ? aim.ahead.z : 0)),
      turn: round(spot.turn),
    },
    going: { at, x: round(x), z: round(z), turn: x || z ? round(turn) : 0 },
  }
}

const isSameDoing = (a: Spot, b: Spot) =>
  a.place === b.place &&
  a.carrying === b.carrying &&
  a.gesture?.id === b.gesture?.id &&
  a.gesture?.count === b.gesture?.count
const isSame = (a: Spot, b: Spot) =>
  a.x === b.x && a.z === b.z && a.turn === b.turn && isSameDoing(a, b)

function isNews(
  told: Step,
  { spot, going }: Step,
  audience: Audience,
  wentAt: number,
) {
  if (!isSameDoing(spot, told.spot)) return true
  const tells = WHO_HAS_TO_KNOW[audience]
  const since = going.at - told.going.at
  const expected = carryOn(told, going.at)
  const off = away(spot, expected)
  if (!tells.isSeen) {
    const wrong = Math.max(off, away(spot, told.spot))
    const hasArrived =
      (audience === 'relayed' || audience === 'led') &&
      going.at - wentAt >= ARRIVED_AFTER_MS
    return (
      (since >= tells.gap && wrong > tells.off) ||
      (hasArrived && wrong > ALLOWED_ERROR_ARRIVED)
    )
  }
  const speed = speedOf(going)
  const went = speedOf(told.going)
  const turned = Math.abs(turnTo(expected.turn, spot.turn))
  if (!speed) {
    if (went) return true
    return (
      since >= tells.gap &&
      (off > ALLOWED_ERROR_STANDING_M || turned > ALLOWED_ERROR_STANDING_M)
    )
  }
  if (since < tells.gap) return false
  if (since >= TELL_AGAIN_AFTER_MS || !went) return true
  return (
    off > tells.off + ALLOWED_ERROR_PER_SPEED * speed || turned > tells.turned
  )
}

const NEWS_SPREAD_MS = 50
const QUICKEST_NEWS_COUNTS_MS = 20_000
const SMOOTHED_OVER_MS = 1_000 / SPEED_CHANGE_RATE
const STEPS_KEPT = 8

type Slip = { x: number; z: number; turn: number; since: number }
const NO_SLIP: Slip = { x: 0, z: 0, turn: 0, since: 0 }

const slipOf = (
  before: Spot | null,
  after: Spot | null,
  since: number,
): Slip =>
  before && after && isWalk(before, after)
    ? {
        x: before.x - after.x,
        z: before.z - after.z,
        turn: turnTo(after.turn, before.turn),
        since,
      }
    : NO_SLIP

function eased(spot: Spot, slip: Slip, at: number): Spot {
  const left = Math.exp(Math.min(0, slip.since - at) / SMOOTHED_OVER_MS)
  if (left < 0.001) return spot
  return {
    ...spot,
    x: spot.x + slip.x * left,
    z: spot.z + slip.z * left,
    turn: spot.turn + slip.turn * left,
  }
}

export function newFollower() {
  let steps: Array<Step & { slip: Slip }> = []
  let ways: Array<{ heardAt: number; took: number }> = []
  let quickest = 0
  let late = NO_SLIP

  function then(at: number): Spot | null {
    const next = steps.findIndex(({ going }) => going.at > at)
    const step = steps.at(next < 0 ? -1 : Math.max(0, next - 1))
    return step ? eased(carryOn(step, at), step.slip, at) : null
  }
  const plain = (now: number) => then(now - quickest - NEWS_SPREAD_MS)
  function at(now: number): Spot | null {
    const spot = plain(now)
    return spot && eased(spot, late, now)
  }

  return {
    hear(step: Step, now: number) {
      if (!isSound(step)) return
      const last = steps.at(-1)
      if (step.going.at === last?.going.at) return
      const before = at(now)
      if (last && step.going.at < last.going.at) {
        steps = []
        ways = []
      }
      const slip = slipOf(then(step.going.at), step.spot, step.going.at)
      steps = [...steps, { ...step, slip }].slice(-STEPS_KEPT)
      ways = ways.filter(
        ({ heardAt }) => heardAt > now - QUICKEST_NEWS_COUNTS_MS,
      )
      ways.push({ heardAt: now, took: now - step.going.at })
      quickest = Math.min(...ways.map(({ took }) => took))
      late = slipOf(before, plain(now), now)
    },
    at,
  }
}
