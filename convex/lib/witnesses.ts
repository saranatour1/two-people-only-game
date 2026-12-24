import { v } from 'convex/values'
import { FRIEND_FROM, HELLO_HELPS_UP_TO, moodOf } from './people.ts'
import type { Known } from './people.ts'

/** Shared by the server and the client: who minds what you do in the street. */

type Shady = {
  /** How much it startles whoever sees it happen, from 0 to 1. */
  jolt: number
  /** How much more they suspect you every second, while they see you at it. */
  rate: number
  /** The offence it is once they have told on you. One of OFFENCES. */
  offence: 'told-on' | 'suspicious'
  /** What they tell the police. */
  call: string
  /** What the diary says they told on, after “told the police about you: ”. */
  diary: string
}

/** Everything that people in the street find suspicious. */
export const SHADY = {
  shoplifting: {
    jolt: 0.6,
    rate: 0,
    offence: 'told-on',
    call: 'Hello, police? Somebody here rattles when they walk.',
    diary: 'a tin where no tin should be',
  },
  'cone-theft': {
    jolt: 0.55,
    rate: 0,
    offence: 'told-on',
    call: 'Hello, police? They took the cone. Yes, the cone.',
    diary: 'a cone that was not theirs',
  },
  graffiti: {
    jolt: 0.6,
    rate: 0,
    offence: 'told-on',
    call: 'Hello, police? There is a cat on the power box. No, painted.',
    diary: 'wet paint and a very fresh cat',
  },
  pile: {
    jolt: 0.5,
    rate: 0,
    offence: 'told-on',
    call: 'Hello, police? They left it there. I am looking at it.',
    diary: 'something left on the pavement',
  },
  cone: {
    jolt: 0,
    rate: 0.09,
    offence: 'told-on',
    call: 'Hello, police? A person with a cone. They are not a road worker.',
    diary: 'walking about with a traffic cone',
  },
  sneaking: {
    jolt: 0,
    rate: 0.16,
    offence: 'suspicious',
    call: 'Hello, police? Somebody is sneaking. In broad public.',
    diary: 'sneaking without a reason',
  },
} as const satisfies Record<string, Shady>
export type ShadyKind = keyof typeof SHADY

export const shadyValidator = v.union(
  v.literal('shoplifting'),
  v.literal('cone-theft'),
  v.literal('graffiti'),
  v.literal('pile'),
  v.literal('cone'),
  v.literal('sneaking'),
)
/** Metres from which people see what you are up to. */
export const SEEN_FROM_M = 15
/** So close that they notice you behind their back. */
export const NOTICED_FROM_BEHIND_M = 3
/** From here on they stop and look at you. */
export const STARES_FROM_SUSPICION = 0.25
/** They keep wondering this long about something that you have done. */
export const WONDERS_MS = 6_000
const WONDERS = 0.2
/** Out of sight, or behaving yourself, they calm down this much a second. */
const CALMS_PER_SECOND = 0.08
/** How much harder on you they are when they cannot stand you. */
const SUSPICION_TIMES_WHEN_DISLIKED = 1.5

/** Where the police note when somebody last told on a player. */
export const TOLD_ON_NOTE = 'told-on'
/** The time on the phone, in which you can still talk to them. */
export const PHONES_POLICE_FOR_MS = 12_000
/** Then nobody else calls about the same player for a while. */
export const NEXT_CALL_AFTER_MS = 4 * 60_000
/** Whoever let it go once does not start again at once. */
export const LETS_GO_FOR_MS = 2 * 60_000

/** What it costs to have seen nothing. */
export const HUSH_MONEY = 8
/** She has principles, and more time than you have money. */
export const INCORRUPTIBLE: ReadonlyArray<string> = ['grandma']

type Eyes = { x: number; z: number; turn: number; all?: boolean }

/**
 * How well somebody sees a player: 0 for not at all, 1 right beside them. Walls
 * are not known here.
 */
export function howClearlySeen(
  { x, z, turn, all = false }: Eyes,
  you: { x: number; z: number },
): number {
  const [dx, dz] = [you.x - x, you.z - z]
  const away = Math.hypot(dx, dz)
  if (away >= SEEN_FROM_M) return 0
  const isAhead = Math.sin(turn) * dx + Math.cos(turn) * dz > 0
  return all || isAhead || away < NOTICED_FROM_BEHIND_M
    ? 1 - away / SEEN_FROM_M
    : 0
}

/** Whether nothing stands between two places. Asks `isWall` every half metre. */
export function isInView(
  from: { x: number; z: number },
  to: { x: number; z: number },
  isWall: (x: number, z: number) => boolean,
): boolean {
  const steps = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.5)
  for (let i = 1; i < steps; i++) {
    const share = i / steps
    if (
      isWall(from.x + (to.x - from.x) * share, from.z + (to.z - from.z) * share)
    )
      return false
  }
  return true
}

/** How much somebody suspects a player after a moment, from 0 to 1. */
export function suspicionAfter(
  level: number,
  {
    sees,
    seconds,
    doing,
    did = null,
    isWondering,
    known,
  }: {
    /** From `clarity`. */
    sees: number
    seconds: number
    /** What the player is at right now. */
    doing: ReadonlyArray<ShadyKind>
    /** What the player did in this very moment. */
    did?: ShadyKind | null
    /** They did something a moment ago. */
    isWondering: boolean
    known: Known
  },
): number {
  const rate = doing.reduce(
    (sum, kind) => sum + SHADY[kind].rate,
    isWondering ? WONDERS : 0,
  )
  const isShady = sees > 0 && (rate > 0 || did !== null)
  if (!isShady) return Math.max(0, level - CALMS_PER_SECOND * seconds)
  // From across the street it still looks odd.
  const clear = 0.6 + 0.6 * sees
  const strict = moodOf(known) === 'fedUp' ? SUSPICION_TIMES_WHEN_DISLIKED : 1
  const more = (did ? SHADY[did].jolt : 0) + rate * seconds
  return Math.min(1, level + more * clear * strict)
}

/** Friends have seen nothing. */
export const keepsQuiet = ({ likes }: Known) => likes >= FRIEND_FROM

/** How likely they believe that it was not what it looked like. */
export const chanceTheyBelieve = (known: Known) =>
  moodOf(known) === 'fedUp'
    ? 0.15
    : known.likes >= HELLO_HELPS_UP_TO
      ? 0.8
      : 0.55

export const BELIEVED: ReadonlyArray<string> = [
  'Oh. That explains it. Mostly.',
  'Hello? Wrong number. Sorry to disturb you.',
  'Well. If you say so. I am putting the phone away. Slowly.',
]
export const DOUBTED: ReadonlyArray<string> = [
  'That is what somebody guilty would say.',
  'I am on hold. Say it again, slower, for the officer.',
  'Yes, officer, they are talking to me now. Very calmly.',
]
export const HUSHED: ReadonlyArray<string> = [
  'What cone? What person? What street?',
  'I have not seen a thing since 1994.',
]
export const OFFENDED = 'I cannot be bought. I have a pension.'
export const LOYAL = 'I saw nothing. For you, I never do.'
