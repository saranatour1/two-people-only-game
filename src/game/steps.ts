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

/**
 * Which way somebody is going, in metres and turns a second, and when that was
 * by their own clock. All zero while they stand.
 */
export type Going = { at: number; x: number; z: number; turn: number }
/**
 * What you are up to: how fast you will be in a moment, in metres a second, and
 * how much further than that you will have got by then.
 */
export type Aim = { x: number; z: number; ahead: { x: number; z: number } }
/** Where somebody was, and how they went on from there. */
export type Step = { spot: Spot; going: Going }
type Way = { x: number; z: number }
type Where = Pick<Spot, 'place' | 'x' | 'z' | 'turn'>

/** A step is good for this long. After that they have probably lost the line. */
export const STEP_TRUSTED_FOR_MS = 4_000
/** So whoever goes straight on says so again before that. */
export const TELL_AGAIN_AFTER_MS = 3_500
/** How long a way is measured over, in milliseconds. */
const SPEED_MEASURED_OVER_MS = 45
/** Metres that others may be wrong about you, and more the faster you are. */
const ALLOWED_ERROR_PER_SPEED = 0.02
/** The same while you stand, for who sees you, and for which way you look. */
const ALLOWED_ERROR_STANDING_M = 0.04
/**
 * Who has to know where you are. Every step you tell is a call to the server, and
 * one more for each page that watches. `gap` is the least time between two steps,
 * `off` how many metres they may be wrong about you, and `turned` the same for
 * which way you look. What you carry or do is always told, and so is where you
 * are before anything you do, see client.ts.
 */
const WHO_HAS_TO_KNOW = {
  /** Your partner or a guest is in the same room. */
  close: { isSeen: true, gap: 100, off: 0.1, turned: 0.3 },
  /** Only people from the other flats. */
  passing: { isSeen: true, gap: 500, off: 0.3, turned: 0.5 },
  /** You walk the pet, and the server lets things happen where you are. */
  led: { isSeen: false, gap: 2_000, off: 1, turned: Infinity },
  /**
   * Your partner hears it over the relay. The server only has to know about where
   * you are, for what they do with you, and exactly once you stand.
   */
  relayed: { isSeen: false, gap: 2_000, off: 1, turned: Infinity },
  /** Your partner is somewhere else, and at most has you on the map. */
  apart: { isSeen: false, gap: 3_000, off: 2, turned: Infinity },
  /** Whoever comes along hears about you then. */
  alone: { isSeen: false, gap: Infinity, off: 0, turned: 0 },
} as const
export type Audience = keyof typeof WHO_HAS_TO_KNOW
/** Whoever stands this long has probably arrived. */
const ARRIVED_AFTER_MS = 400
const ALLOWED_ERROR_ARRIVED = 0.3

/** Of two, the one who has to know more. */
export const closer = (one: Audience, other: Audience): Audience => {
  const order = Object.keys(WHO_HAS_TO_KNOW)
  return order.indexOf(one) < order.indexOf(other) ? one : other
}
/** Faster than this nobody turns: they looked the other way at once. */
const TURNED_AT_ONCE_ABOVE = 6
/** Metres a second. Less is the end of a walk, and not a way to go on. */
const STANDS_STILL_BELOW = 0.15
/** Further than anything drives in a moment: they were put there. */
const PUT_THERE_BEYOND_M = 5

const turnTo = (from: number, to: number) =>
  Math.atan2(Math.sin(to - from), Math.cos(to - from))
const speedOf = ({ x, z }: Going) => Math.hypot(x, z)
const away = (a: Way, b: Way) => Math.hypot(a.x - b.x, a.z - b.z)
const isWalk = (from: Where, to: Where) =>
  from.place === to.place && away(from, to) <= PUT_THERE_BEYOND_M

const round = (value: number) => Math.round(value * 100) / 100

/** Where somebody has got to, if they have gone on like that since. */
export function carryOn({ spot, going }: Step, at: number): Spot {
  const seconds =
    Math.min(Math.max(at - going.at, 0), STEP_TRUSTED_FOR_MS) / 1_000
  if (!seconds) return spot
  // Whoever turns goes round a bend. Half of the turn is the way across it.
  const half = (going.turn * seconds) / 2
  const [sin, cos] = [Math.sin(half), Math.cos(half)]
  return {
    ...spot,
    x: spot.x + (going.x * cos + going.z * sin) * seconds,
    z: spot.z + (going.z * cos - going.x * sin) * seconds,
    turn: spot.turn + going.turn * seconds,
  }
}

/**
 * Decides when the others have to hear about you. They go on the way you were
 * going, so there is nothing to say until that is no longer where you are.
 */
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
    // A tab in the background looks up now and then, which says nothing.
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
    /** For when it did not get through. The next look tells it again. */
    forget() {
      told = null
    },
    /**
     * What to tell them now, or null. `isAsked` is for when they have to know
     * exactly, and then the only reason not to tell is that they do.
     */
    look(
      spot: Spot,
      at: number,
      {
        audience,
        isAsked = false,
        aim = null,
      }: { audience: Audience; isAsked?: boolean; aim?: Aim | null },
    ): Step | null {
      const step = stepOf(spot, goingOf(spot, at), aim)
      if (speedOf(step.going)) wentAt = at
      if (told && isAsked && isSame(told.spot, step.spot)) return null
      if (told && !isAsked && !isNews(told, step, audience, wentAt)) return null
      told = step
      return step
    },
  }
}

/**
 * Somebody who starts or stops does it over a moment, and `newFollower` shows a
 * surprise over the same moment. So they can hear at once how it will end.
 */
function stepOf(spot: Spot, measured: Going, aim: Aim | null): Step {
  const { at, turn } = measured
  // Round a bend it is never quite that fast. And whoever has not moved goes
  // nowhere, whatever they were up to when the picture stopped.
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
  // The server does not walk you on, and only knows the last place you told it.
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
    // Where a walk ends is always told, and exactly.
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

/** The way takes longer one time than the next. Most news comes in by then. */
const NEWS_SPREAD_MS = 50
/** How far back the quickest news counts, for how long the way takes. */
const QUICKEST_NEWS_COUNTS_MS = 20_000
/** How long a change takes to smooth out. As long as getting up to speed. */
const SMOOTHED_OVER_MS = 1_000 / SPEED_CHANGE_RATE
const STEPS_KEPT = 8

type Slip = { x: number; z: number; turn: number; since: number }
const NO_SLIP: Slip = { x: 0, z: 0, turn: 0, since: 0 }

/** How far `before` is from `after`, to be made up for from then on. */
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
  const left = Math.exp((slip.since - at) / SMOOTHED_OVER_MS)
  if (left < 0.001) return spot
  return {
    ...spot,
    x: spot.x + slip.x * left,
    z: spot.z + slip.z * left,
    turn: spot.turn + slip.turn * left,
  }
}

/**
 * Shows somebody as they were a moment ago, which is as long as news takes to
 * get here. When there is none, they go on as they said.
 */
export function newFollower() {
  /** Each with how far it was from what the one before had led to expect. */
  let steps: Array<Step & { slip: Slip }> = []
  /** How much longer than none the way took. The clocks may differ as well. */
  let ways: Array<{ heardAt: number; took: number }> = []
  let quickest = 0
  /** What came too late to be shown in its time. */
  let late = NO_SLIP

  /** Where they were by their own clock. */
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
    /** For every answer, also when it says the same as the last one. */
    hear(step: Step, now: number) {
      const last = steps.at(-1)
      if (step.going.at === last?.going.at) return
      const before = at(now)
      // Their clock was set back, or it is another computer.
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
    /** Where they are in this frame. */
    at,
  }
}
