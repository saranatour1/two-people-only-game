import { v } from 'convex/values'
import type { Infer } from 'convex/values'

const SECOND = 1_000
const MINUTE = 60 * SECOND

type Point = { x: number; z: number }
type Random = () => number

export const howValidator = v.union(v.literal('lead'), v.literal('carrier'))
export type How = Infer<typeof howValidator>

export const endsValidator = v.union(
  v.literal('along'),
  v.literal('dug'),
  v.literal('sausage'),
  v.literal('shoe'),
  v.literal('rolled'),
  v.literal('watched'),
  v.literal('held'),
  v.literal('waited'),
  v.literal('coaxed'),
  v.literal('dragged'),
  v.literal('carried'),
  v.literal('bagged'),
  v.literal('left'),
  v.literal('friends'),
  v.literal('played'),
  v.literal('growled'),
  v.literal('bolted'),
)
export type Ends = Infer<typeof endsValidator>

export const strangerValidator = v.union(
  v.literal('bismarck'),
  v.literal('karlo'),
  v.literal('strolch'),
)
export type StrangerId = Infer<typeof strangerValidator>
export const STRANGERS: Record<StrangerId, { name: string; look: string }> = {
  bismarck: { name: 'Bismarck', look: 'red-dachshund' },
  karlo: { name: 'Karlo', look: 'black-cat' },
  strolch: { name: 'Strolch', look: 'mixed-breed' },
}

export const happeningValidator = v.object({
  id: v.string(),
  kind: v.union(
    v.literal('smell'),
    v.literal('sit'),
    v.literal('pile'),
    v.literal('meet'),
  ),
  at: v.number(),
  until: v.number(),
  x: v.number(),
  z: v.number(),
  turn: v.number(),
  who: v.optional(strangerValidator),
  tight: v.optional(v.boolean()),
  tries: v.optional(v.number()),
  triedAt: v.optional(v.number()),
  ends: v.optional(endsValidator),
})
export type Happening = Infer<typeof happeningValidator>
export type Kind = Happening['kind']

export const walkValidator = v.object({
  id: v.string(),
  by: v.id('users'),
  at: v.number(),
  how: howValidator,
  now: v.optional(happeningValidator),
  seen: v.array(endsValidator),
  metAt: v.optional(v.number()),
  with: v.optional(strangerValidator),
  carried: v.optional(v.number()),
  boxedAt: v.optional(v.number()),
  last: v.optional(v.object({ x: v.number(), z: v.number() })),
  movedAt: v.optional(v.number()),
})
export type Walk = Infer<typeof walkValidator>

export const trailValidator = v.object({
  saw: v.array(v.string()),
  told: v.array(v.string()),
  next: v.optional(v.string()),
})
export type Trail = Infer<typeof trailValidator>

export const lostValidator = v.object({
  id: v.string(),
  by: v.optional(v.id('users')),
  at: v.number(),
  until: v.number(),
  from: v.object({ x: v.number(), z: v.number() }),
  hideout: v.number(),
  near: v.object({ x: v.number(), z: v.number() }),
  bolts: v.number(),
  trail: v.optional(trailValidator),
})
export type Lost = Infer<typeof lostValidator>

export const pileValidator = v.object({
  x: v.number(),
  z: v.number(),
  turn: v.number(),
  at: v.number(),
})

export const strollValidator = v.object({
  offer: v.optional(v.object({ by: v.id('users'), at: v.number() })),
  hands: v.optional(
    v.object({ lead: v.id('users'), follow: v.id('users'), at: v.number() }),
  ),
  easedAt: v.optional(v.number()),
  coffee: v.optional(
    v.object({ at: v.number(), cups: v.array(v.id('users')) }),
  ),
})

export const home = v.object({
  walk: v.optional(walkValidator),
  lost: v.optional(lostValidator),
  slippedAt: v.optional(v.number()),
  piles: v.optional(v.array(pileValidator)),
  stroll: v.optional(strollValidator),
  dug: v.optional(v.object({ from: v.number(), money: v.number() })),
})
type Home = Infer<typeof home>

export const keeps = v.object({})

type PetAt = { at: string; userId?: string } | undefined

export const walkOf = (petAt: PetAt, walkies: Home | undefined) => {
  const walk = walkies?.walk
  return walk && petAt?.at === 'out' && petAt.userId === walk.by ? walk : null
}
export const lostOf = (petAt: PetAt, walkies: Home | undefined) =>
  (petAt?.at === 'lost' && walkies?.lost) || null

export const FIRST_HAPPENING_MS = 22 * SECOND
export const NEXT_HAPPENING_MS = {
  least: 26 * SECOND,
  most: 46 * SECOND,
} as const
export const SETTLE_IN_MS = 40 * SECOND
const HAPPENS = 0.85
const HAPPENS_HAND_IN_HAND = 0.4
const COUNTS_AS_WALKED_M = 4
export const IDLE_MS = 10 * MINUTE

export const LASTS_MS: Record<Kind, number> = {
  smell: 16 * SECOND,
  sit: 45 * SECOND,
  pile: 50 * SECOND,
  meet: 7 * SECOND,
}
export const DOG_SQUATS_MS = 4.5 * SECOND
export const endWhenWalkerLeaves = (
  { kind, at }: Pick<Happening, 'kind' | 'at'>,
  now: number,
): Ends | null =>
  kind === 'sit'
    ? 'waited'
    : kind === 'pile' && now - at > DOG_SQUATS_MS
      ? 'left'
      : null
export const ENDING_MS = 6 * SECOND
export const MEET_BISMARCK_AGAIN_MS = 2 * MINUTE
export const COAX_AGAIN_MS = 2.5 * SECOND

const KINDS: Record<'cat' | 'dog', ReadonlyArray<readonly [Kind, number]>> = {
  dog: [
    ['smell', 0.45],
    ['pile', 0.25],
    ['meet', 0.3],
  ],
  cat: [
    ['sit', 0.45],
    ['meet', 0.3],
    ['smell', 0.25],
  ],
}

function pickByShare<T>(
  all: ReadonlyArray<readonly [T, number]>,
  random: Random,
  not?: T,
): T {
  const left = all.filter(([one]) => one !== not)
  let luck = random() * left.reduce((sum, [, share]) => sum + share, 0)
  for (const [one, share] of left) if ((luck -= share) < 0) return one
  return left[0][0]
}

export function rollKind(
  species: string,
  { last, hands = false }: { last?: Kind; hands?: boolean },
  random: Random,
): Kind | null {
  if (random() > (hands ? HAPPENS_HAND_IN_HAND : HAPPENS)) return null
  return pickByShare(KINDS[species === 'dog' ? 'dog' : 'cat'], random, last)
}
export const rollStranger = (last: StrangerId | undefined, random: Random) =>
  pickByShare<StrangerId>(
    [
      ['karlo', 1],
      ['strolch', 1],
    ],
    random,
    last,
  )

export const hasWalked = ({ last }: Pick<Walk, 'last'>, spot: Point) =>
  !last || away(last, spot) > COUNTS_AS_WALKED_M
export const isIdle = (
  { at, movedAt }: Pick<Walk, 'at' | 'movedAt'>,
  now: number,
) => now - (movedAt ?? at) > IDLE_MS

const SLIPS_WHEN_PULLED_BACK = 0.12
export const rollHold = (random: Random): Ends =>
  random() < SLIPS_WHEN_PULLED_BACK ? 'bolted' : 'held'
const SMELL_ENDS: Record<
  'cat' | 'dog',
  ReadonlyArray<readonly [Ends, number]>
> = {
  dog: [
    ['along', 0.27],
    ['dug', 0.25],
    ['sausage', 0.18],
    ['shoe', 0.15],
    ['rolled', 0.15],
  ],
  cat: [
    ['along', 0.5],
    ['watched', 0.5],
  ],
}
const lastOfKind = (
  all: ReadonlyArray<readonly [Ends, number]>,
  seen: ReadonlyArray<Ends>,
) => seen.filter((ends) => all.some(([one]) => one === ends)).at(-1)
export function rollSmell(
  species: string,
  { seen, canDig }: { seen: ReadonlyArray<Ends>; canDig: boolean },
  random: Random,
): Ends {
  const all = SMELL_ENDS[species === 'dog' ? 'dog' : 'cat'].filter(
    ([ends]) => canDig || ends !== 'dug',
  )
  return pickByShare(all, random, lastOfKind(all, seen))
}
export const MAX_DUG_A_DAY = 2
const MOST_DUG_A_DAY = 6
const DAY = 24 * 60 * MINUTE
export const dugToday = (dug: Home['dug'], now: number) =>
  dug && now - dug.from < DAY ? dug : { from: now, money: 0 }
export const canDig = (dug: Home['dug'], now: number) =>
  dugToday(dug, now).money < MOST_DUG_A_DAY

export const rollCoax = (tries: number, random: Random): Ends | null =>
  random() < 0.5 + tries * 0.2 ? 'coaxed' : null
export function rollPull(random: Random): Ends | null {
  const luck = random()
  return luck < 0.18 ? 'bolted' : luck < 0.6 ? 'dragged' : null
}

const MEETS: ReadonlyArray<readonly [Ends, number]> = [
  ['friends', 0.35],
  ['played', 0.3],
  ['growled', 0.25],
  ['bolted', 0.1],
]
const MEETS_ON_TIGHT_LEAD: typeof MEETS = [
  ['friends', 0.45],
  ['growled', 0.55],
]
export const rollMeet = (
  { tight, seen }: { tight: boolean; seen: ReadonlyArray<Ends> },
  random: Random,
): Ends =>
  tight
    ? pickByShare(MEETS_ON_TIGHT_LEAD, random)
    : pickByShare(MEETS, random, lastOfKind(MEETS, seen))

const FUN_PER_MINUTE = 5
const CARRIED_MINUTE_COUNTS = 0.4
const MOST_FUN = 45
const MOST_JOY = 8
export const SHORTEST_WALK_MS = MINUTE

const JOY_OF_ENDING: Record<Ends, { fun: number; joy: number }> = {
  along: { fun: 4, joy: 1 },
  dug: { fun: 6, joy: 1 },
  sausage: { fun: 7, joy: 1 },
  shoe: { fun: 5, joy: 1 },
  rolled: { fun: 8, joy: 1 },
  watched: { fun: 5, joy: 1 },
  held: { fun: 0, joy: -0.5 },
  waited: { fun: 1, joy: 1 },
  coaxed: { fun: 2, joy: 1 },
  dragged: { fun: 0, joy: -2 },
  carried: { fun: 0, joy: -1 },
  bagged: { fun: 0, joy: 0 },
  left: { fun: 0, joy: 0 },
  friends: { fun: 4, joy: 1 },
  played: { fun: 8, joy: 1 },
  growled: { fun: 1, joy: 0 },
  bolted: { fun: 0, joy: 0 },
}

type Way = Pick<Walk, 'at' | 'how' | 'carried' | 'boxedAt'>
export const carriedFor = (
  { at, how, carried = 0, boxedAt = at }: Way,
  now: number,
) => carried + (how === 'carrier' ? now - boxedAt : 0)

export const withWayOfCarrying = (
  walk: Way,
  how: How,
  now: number,
): Partial<Walk> =>
  walk.how === how
    ? {}
    : how === 'carrier'
      ? { how, boxedAt: now }
      : { how, boxedAt: undefined, carried: carriedFor(walk, now) }

export function worthOfWalk(
  walk: Way & Pick<Walk, 'seen'>,
  now: number,
): { fun: number; joy: number } {
  const { at, seen } = walk
  if (now - at < SHORTEST_WALK_MS) return { fun: 0, joy: 0 }
  const boxed = carriedFor(walk, now)
  const minutes = (now - at - boxed * (1 - CARRIED_MINUTE_COUNTS)) / MINUTE
  const sum = (of: 'fun' | 'joy') =>
    seen.reduce((total, ends) => total + JOY_OF_ENDING[ends][of], 0)
  return {
    fun: Math.round(Math.min(MOST_FUN, minutes * FUN_PER_MINUTE + sum('fun'))),
    joy: Math.max(-MOST_JOY, Math.min(MOST_JOY, minutes + sum('joy'))),
  }
}

const DIARY_WORTHY: ReadonlyArray<readonly [Ends, string]> = [
  ['played', 'made a friend and played'],
  ['dug', 'dug up some money'],
  ['sausage', 'found half a sausage'],
  ['rolled', 'rolled in something'],
  ['shoe', 'found somebody’s shoe'],
  ['watched', 'lost a staring contest with a pigeon'],
  ['dragged', 'was dragged part of the way'],
  ['growled', 'told somebody off'],
  ['friends', 'made a friend'],
  ['carried', 'came back by carrier'],
  ['coaxed', 'sat down and had to be asked nicely'],
  ['waited', 'sat down until further notice'],
  ['left', 'left something on the pavement'],
  ['along', 'followed a smell'],
]

export function diaryLine(
  { at, seen }: Pick<Walk, 'at' | 'seen'>,
  names: { walker: string; pet: string },
  now: number,
): string | null {
  if (now - at < SHORTEST_WALK_MS) return null
  const minutes = Math.round((now - at) / MINUTE)
  const long = `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`
  const told = DIARY_WORTHY.find(([ends]) => seen.includes(ends))?.[1]
  return `${names.walker} walked ${names.pet} for ${long}.${
    told ? ` ${names.pet} ${told}.` : ''
  }`
}

export const COMES_HOME_BY_ITSELF_MS = 10 * MINUTE
export const MAX_BOLTS = 1
const SEARCH_AREA_OFF_BY_M = { least: 10, most: 20 } as const
export const FIND_REACH = 20

export const HIDEOUTS: ReadonlyArray<Point & { turn: number }> = [
  { x: -50.8, z: -8, turn: 4.71 },
  { x: 43.6, z: 13, turn: 4.71 },
  { x: -66.3, z: 27.7, turn: 3.93 },
  { x: -56.1, z: 65.1, turn: 2.36 },
  { x: -25, z: 26.4, turn: 0 },
  { x: -16, z: 78, turn: 3.93 },
  { x: 27.7, z: 86.7, turn: 3.93 },
  { x: 59, z: 116.6, turn: 3.14 },
  { x: 84.1, z: 3.1, turn: 3.93 },
  { x: -13.1, z: -12.9, turn: 2.36 },
  { x: 31, z: 147, turn: 3.14 },
  { x: -46, z: 114.6, turn: 3.14 },
]

const away = (one: Point, other: Point) =>
  Math.hypot(one.x - other.x, one.z - other.z)

export function rollHideout(
  from: Point,
  not: number | null,
  random: Random,
  among = 4,
) {
  const far = HIDEOUTS.map((place, index) => ({
    index,
    away: away(place, from),
  })).filter(({ index, away }) => index !== not && away > 28)
  const near = far.sort((one, other) => one.away - other.away).slice(0, among)
  return near[Math.floor(random() * near.length)].index
}

export function roughly(
  { x, z }: Point,
  random: Random,
  vague: { least: number; most: number } = SEARCH_AREA_OFF_BY_M,
): Point {
  const turn = random() * Math.PI * 2
  const off = vague.least + random() * (vague.most - vague.least)
  return { x: x + Math.sin(turn) * off, z: z + Math.cos(turn) * off }
}

export const PILE_STAYS_MS = 20 * MINUTE
export const MAX_PILES = 6

export const HAND_HELD_OUT_MS = 25 * SECOND
export const ARMS_LENGTH = 4
export const STROLL_EASES_EVERY_MS = 30 * SECOND
export const EASE = 4
const BENCH_WIDTH = 0.9

type Spot = Point & { place: string; gesture?: { id: string } }
const isSitting = (spot: Spot) => Boolean(spot.gesture?.id.startsWith('sit'))
export const onOneBench = (one: Spot, other: Spot) =>
  one.place === 'town' &&
  other.place === 'town' &&
  isSitting(one) &&
  isSitting(other) &&
  away(one, other) < BENCH_WIDTH
export const isWithin = (one: Spot, other: Spot, metres: number) =>
  one.place === other.place && away(one, other) <= metres
export const isStrolling = (spot: Spot | undefined): spot is Spot =>
  spot !== undefined && spot.place === 'town' && !isSitting(spot)

export const CAFE: Point = { x: -35.6, z: 61.6 }
export const CAFE_REACH = 9
export const COFFEE_PRICE = 3
export const COFFEE_ENERGY = 8
export const COFFEE_AGAIN_MS = 8 * MINUTE
export const COFFEE_EASES_ANGER = 5
