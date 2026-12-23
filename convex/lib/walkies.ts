import { v } from 'convex/values'
import type { Infer } from 'convex/values'

/** Shared by the server and the client. Every chance, price and time of walks. */
const SECOND = 1_000
const MINUTE = 60 * SECOND

type Point = { x: number; z: number }
type Random = () => number

/** On the lead things happen. In the carrier nothing does, and it minds that. */
export const howValidator = v.union(v.literal('lead'), v.literal('carrier'))
export type How = Infer<typeof howValidator>

export const endsValidator = v.union(
  // A smell: followed to its end, with luck to money, or not at all.
  v.literal('along'),
  v.literal('dug'),
  v.literal('held'),
  // A cat that sat down.
  v.literal('waited'),
  v.literal('coaxed'),
  v.literal('dragged'),
  v.literal('carried'),
  // What a dog leaves behind.
  v.literal('bagged'),
  v.literal('left'),
  // Another animal.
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
/** Who else is out. Bismarck has a lead and somebody holding it. */
export const STRANGERS: Record<StrangerId, { name: string; look: string }> = {
  bismarck: { name: 'Bismarck', look: 'red-dachshund' },
  karlo: { name: 'Karlo', look: 'black-cat' },
  strolch: { name: 'Strolch', look: 'mixed-breed' },
}

/** Something that happens on the way, the same on both screens. */
export const happeningValidator = v.object({
  id: v.string(),
  kind: v.union(
    v.literal('smell'),
    v.literal('sit'),
    v.literal('pile'),
    v.literal('meet'),
  ),
  at: v.number(),
  /** It ends by itself then. Once it has ended, how long that shows. */
  until: v.number(),
  /** Where the walker was, and a way to go. */
  x: v.number(),
  z: v.number(),
  turn: v.number(),
  who: v.optional(strangerValidator),
  /** The lead is held tight, so nobody plays and nobody runs. */
  tight: v.optional(v.boolean()),
  /** How often somebody asked it to get up, and when they last did. */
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
  /** How things ended so far, for the diary. */
  seen: v.array(endsValidator),
  metAt: v.optional(v.number()),
})
export type Walk = Infer<typeof walkValidator>

export const lostValidator = v.object({
  id: v.string(),
  /** Whoever had the lead. */
  by: v.id('users'),
  at: v.number(),
  /** It comes home by itself then. */
  until: v.number(),
  /** Where it ran off, and which of HIDEOUTS it ran to. */
  from: v.object({ x: v.number(), z: v.number() }),
  hideout: v.number(),
  /** The middle of the area on the map, which is never exactly right. */
  near: v.object({ x: v.number(), z: v.number() }),
  /** How often it has run on, because somebody came too fast. */
  bolts: v.number(),
})
export type Lost = Infer<typeof lostValidator>

export const pileValidator = v.object({
  x: v.number(),
  z: v.number(),
  turn: v.number(),
  at: v.number(),
})

export const strollValidator = v.object({
  /** A hand held out, waiting for the other one. */
  offer: v.optional(v.object({ by: v.id('users'), at: v.number() })),
  hands: v.optional(
    v.object({ lead: v.id('users'), follow: v.id('users'), at: v.number() }),
  ),
  easedAt: v.optional(v.number()),
  coffee: v.optional(
    v.object({ at: v.number(), cups: v.array(v.id('users')) }),
  ),
})

/** What a flat stores for walking the pet. Every field must be optional. */
export const home = v.object({
  // Counts only while `petAt` says the same: jail, death and moving out move
  // the pet without asking here. See `walkOf` and `lostOf`.
  walk: v.optional(walkValidator),
  lost: v.optional(lostValidator),
  piles: v.optional(v.array(pileValidator)),
  stroll: v.optional(strollValidator),
})
type Home = Infer<typeof home>

/** What a player takes along to their next flat for walking the pet. */
export const keeps = v.object({})

type PetAt = { at: string; userId?: string } | undefined

/** The walk that is going on, or null if the pet is not on it any more. */
export const walkOf = (petAt: PetAt, walkies: Home | undefined) => {
  const walk = walkies?.walk
  return walk && petAt?.at === 'out' && petAt.userId === walk.by ? walk : null
}
export const lostOf = (petAt: PetAt, walkies: Home | undefined) =>
  (petAt?.at === 'lost' && walkies?.lost) || null

// Things that happen

/** The first thing comes soon, or a walk round the block would be empty. */
export const FIRST_MS = 22 * SECOND
/** How often the server looks after a walk, and lets something happen. */
export const NEXT_MS = { least: 26 * SECOND, most: 46 * SECOND } as const
/** Nobody has reached the street or their own hall before then. */
export const SETTLE_IN_MS = 40 * SECOND
const HAPPENS = 0.85

/** How long each lasts if nobody does anything about it. */
export const LASTS_MS: Record<Kind, number> = {
  smell: 16 * SECOND,
  sit: 45 * SECOND,
  pile: 50 * SECOND,
  meet: 7 * SECOND,
}
/** How long an ending shows. */
export const ENDING_MS = 6 * SECOND
/** Bismarck is interesting once per round. */
export const MEET_AGAIN_MS = 2 * MINUTE
/** How long a cat thinks about it before you may ask again. */
export const TRY_AGAIN_MS = 2.5 * SECOND

const KINDS: Record<'cat' | 'dog', ReadonlyArray<readonly [Kind, number]>> = {
  dog: [
    ['smell', 0.45],
    ['pile', 0.25],
    ['meet', 0.3],
  ],
  cat: [
    ['sit', 0.6],
    ['meet', 0.4],
  ],
}

/** What happens next, if anything. */
export function rollKind(species: string, random: Random): Kind | null {
  if (random() > HAPPENS) return null
  const kinds = KINDS[species === 'dog' ? 'dog' : 'cat']
  let left = random()
  for (const [kind, share] of kinds) if ((left -= share) < 0) return kind
  return kinds[0][0]
}

/** Pulling back may cost you the dog. */
const SLIPS = 0.12
export const rollHold = (random: Random): Ends =>
  random() < SLIPS ? 'bolted' : 'held'
/** Dogs find things. Now and then these are worth something. */
const DIGS = 0.35
export const rollSmell = (random: Random): Ends =>
  random() < DIGS ? 'dug' : 'along'
export const MOST_DUG = 2

/** Asking nicely works better every time. Null means that it stays there. */
export const rollCoax = (tries: number, random: Random): Ends | null =>
  random() < 0.5 + tries * 0.2 ? 'coaxed' : null
export function rollPull(random: Random): Ends | null {
  const luck = random()
  return luck < 0.18 ? 'bolted' : luck < 0.6 ? 'dragged' : null
}

export function rollMeet(tight: boolean, random: Random): Ends {
  const luck = random()
  if (tight) return luck < 0.45 ? 'friends' : 'growled'
  if (luck < 0.35) return 'friends'
  if (luck < 0.65) return 'played'
  return luck < 0.9 ? 'growled' : 'bolted'
}

// Coming home

const FUN_PER_MINUTE = 5
const MOST_FUN = 45
const MOST_JOY = 8
/** Out for less than this was only the stairs. */
export const SHORTEST_MS = MINUTE

/** What an ending adds to the fun of a walk, and to what it thinks of you. */
const FEELS: Record<Ends, { fun: number; joy: number }> = {
  along: { fun: 4, joy: 1 },
  dug: { fun: 6, joy: 1 },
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

/** What a walk was worth. Nobody enjoys the view from a carrier much. */
export function worth(
  { at, how, seen }: Pick<Walk, 'at' | 'how' | 'seen'>,
  now: number,
): { fun: number; joy: number } {
  if (now - at < SHORTEST_MS) return { fun: 0, joy: 0 }
  const minutes = (now - at) / MINUTE
  const share = how === 'carrier' ? 0.4 : 1
  const sum = (of: 'fun' | 'joy') =>
    seen.reduce((total, ends) => total + FEELS[ends][of], 0)
  return {
    fun: Math.round(
      Math.min(MOST_FUN, minutes * FUN_PER_MINUTE * share + sum('fun')),
    ),
    joy: Math.max(-MOST_JOY, Math.min(MOST_JOY, minutes * share + sum('joy'))),
  }
}

/** Endings worth a word in the diary, the best first. */
const TOLD: ReadonlyArray<readonly [Ends, string]> = [
  ['played', 'made a friend and played'],
  ['dug', 'dug up some money'],
  ['dragged', 'was dragged part of the way'],
  ['growled', 'told somebody off'],
  ['friends', 'made a friend'],
  ['carried', 'came back by carrier'],
  ['coaxed', 'sat down and had to be asked nicely'],
  ['waited', 'sat down until further notice'],
  ['left', 'left something on the pavement'],
  ['along', 'followed a smell'],
]

/** One line for the diary, or null when there was no walk to speak of. */
export function diaryLine(
  { at, seen }: Pick<Walk, 'at' | 'seen'>,
  names: { walker: string; pet: string },
  now: number,
): string | null {
  if (now - at < SHORTEST_MS) return null
  const minutes = Math.round((now - at) / MINUTE)
  const long = `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`
  const told = TOLD.find(([ends]) => seen.includes(ends))?.[1]
  return `${names.walker} walked ${names.pet} for ${long}.${
    told ? ` ${names.pet} ${told}.` : ''
  }`
}

// Running off

/** How long nobody has to find it before it is hungry enough to come home. */
export const LOST_MS = 10 * MINUTE
/** A cat runs on this often before it gives up. */
export const MAX_BOLTS = 1
/** How far off the area on the map is, in metres. */
const VAGUE = { least: 10, most: 20 } as const
/** The server hears late where somebody is. */
export const FIND_REACH = 20

/** Corners of the old town, each of them checked to be somewhere you can stand. */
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

/** Close enough to find on foot, and never where it can be seen from here. */
export function rollHideout(from: Point, not: number | null, random: Random) {
  const far = HIDEOUTS.map((place, index) => ({
    index,
    away: away(place, from),
  })).filter(({ index, away }) => index !== not && away > 28)
  // From the supermarket, it runs back to the part of town it knows.
  const near = far.sort((one, other) => one.away - other.away).slice(0, 4)
  return near[Math.floor(random() * near.length)].index
}

export function roughly({ x, z }: Point, random: Random): Point {
  const turn = random() * Math.PI * 2
  const off = VAGUE.least + random() * (VAGUE.most - VAGUE.least)
  return { x: x + Math.sin(turn) * off, z: z + Math.cos(turn) * off }
}

/** Nobody walks through these for ever. It rains a lot. */
export const PILE_STAYS_MS = 20 * MINUTE
export const MAX_PILES = 6

// Strolling

/** How long a hand stays held out. */
export const OFFER_MS = 25 * SECOND
/** How close you have to be for that, as the server knows it. */
export const ARMS_LENGTH = 4
/** Side by side for this long takes this much off everybody's anger. */
export const EASE_EVERY_MS = 30 * SECOND
export const EASE = 4
/** How far two people on the same bench are apart at most. */
const BENCH_WIDTH = 0.9

type Spot = Point & { place: string; gesture?: { id: string } }
const isSitting = (spot: Spot) => Boolean(spot.gesture?.id.startsWith('sit'))
/** Benches are the only seats in town. */
export const onOneBench = (one: Spot, other: Spot) =>
  one.place === 'town' &&
  other.place === 'town' &&
  isSitting(one) &&
  isSitting(other) &&
  away(one, other) < BENCH_WIDTH
export const isWithin = (one: Spot, other: Spot, metres: number) =>
  one.place === other.place && away(one, other) <= metres
/** Nothing starts while the walker has a rest. */
export const isStrolling = (spot: Spot | undefined): spot is Spot =>
  spot !== undefined && spot.place === 'town' && !isSitting(spot)

/** The window of the café on the square. At its door they want you to work. */
export const CAFE: Point = { x: -33.2, z: 60.3 }
export const CAFE_REACH = 9
export const COFFEE_PRICE = 3
/** What a cup does for you, and how long until the next one does it again. */
export const COFFEE_ENERGY = 8
export const COFFEE_AGAIN_MS = 8 * MINUTE
/** A coffee somebody brought you takes the edge off. */
export const COFFEE_EASE = 5
