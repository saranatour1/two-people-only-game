import { v } from 'convex/values'
import { FRIEND_FROM } from './friendship.ts'
import { HELLO_HELPS_UP_TO, moodOf } from './people.ts'
import type { Known } from './people.ts'

type Shady = {
  jolt: number
  rate: number
  offence: 'told-on' | 'suspicious'
  call: string
  diary: string
}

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
export const SEEN_FROM_M = 15
export const NOTICED_FROM_BEHIND_M = 3
export const STARES_FROM_SUSPICION = 0.25
export const WONDERS_MS = 6_000
const WONDERS = 0.2
const CALMS_PER_SECOND = 0.08
const SUSPICION_TIMES_WHEN_DISLIKED = 1.5

export const TOLD_ON_NOTE = 'told-on'
export const PHONES_POLICE_FOR_MS = 12_000
export const NEXT_CALL_AFTER_MS = 4 * 60_000
export const LETS_GO_FOR_MS = 2 * 60_000

export const HUSH_MONEY = 8
export const INCORRUPTIBLE: ReadonlyArray<string> = ['grandma']

type Eyes = { x: number; z: number; turn: number; all?: boolean }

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
    sees: number
    seconds: number
    doing: ReadonlyArray<ShadyKind>
    did?: ShadyKind | null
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
  const clear = 0.6 + 0.6 * sees
  const strict = moodOf(known) === 'fedUp' ? SUSPICION_TIMES_WHEN_DISLIKED : 1
  const more = (did ? SHADY[did].jolt : 0) + rate * seconds
  return Math.min(1, level + more * clear * strict)
}

export const keepsQuiet = ({ likes }: Known) => likes >= FRIEND_FROM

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
