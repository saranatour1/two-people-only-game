import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import { GAME_DAY, GAME_HOUR } from './clock.ts'
import { isKind } from './rental.ts'
import type { Kind } from './rental.ts'
import { habitsValidator, nightValidator } from './sleepwalk.ts'

/**
 * Going to bed, and what the partner gathers in the meantime. All money in here
 * is in whole cents, because that is how Pfand is paid.
 */

const MINUTE = 60_000

export const bagValidator = v.object({
  can: v.optional(v.number()),
  water: v.optional(v.number()),
  beer: v.optional(v.number()),
})
export const findKind = v.union(
  v.literal('rolls'),
  v.literal('coffee'),
  v.literal('flower'),
  v.literal('coins'),
  v.literal('box'),
  v.literal('gnome'),
)
const energyValidator = v.object({ level: v.number(), at: v.number() })

export const sleeperValidator = v.object({
  // Never slept when missing, which means rested.
  energy: v.optional(energyValidator),
  // Bottles they carry around.
  bag: v.optional(bagValidator),
  // Which finds their partner has already picked up during this sleep.
  found: v.optional(v.array(v.number())),
  // What waits by their bed.
  pile: v.optional(v.array(findKind)),
  // Their last sleep.
  slept: v.optional(v.object({ from: v.number(), to: v.number() })),
  // What they do in their sleep. See lib/sleepwalk.ts.
  habits: v.optional(habitsValidator),
  // The walk they are on.
  night: v.optional(nightValidator),
})

/** What a flat stores for sleeping. Every field must be optional. */
export const home = v.object({
  players: v.optional(v.record(v.id('users'), sleeperValidator)),
  // Until when a place in town has no bottles, by its number in BOTTLE_SPOTS.
  emptyUntil: v.optional(v.record(v.string(), v.number())),
  // Bottles in Grandma's car.
  trunk: v.optional(bagValidator),
  // Cents that do not make a whole euro yet.
  change: v.optional(v.number()),
  // What the machine has paid out since `from`.
  paid: v.optional(v.object({ from: v.number(), cents: v.number() })),
  gnomes: v.optional(v.number()),
})

/** What a player takes along to their next flat for sleeping. */
export const keeps = v.object({
  energy: v.optional(v.number()),
  habits: v.optional(habitsValidator),
})

export type Sleeper = Infer<typeof sleeperValidator>
export type Bag = Infer<typeof bagValidator>
export type BottleId = keyof Bag
export type FindKind = Infer<typeof findKind>
export type Energy = Infer<typeof energyValidator>

export const MAX_ENERGY = 100
/** Sixteen hours, as for everybody. */
export const AWAKE_MS = 16 * GAME_HOUR
const REST_MS = 10 * MINUTE
/** At or below this, a player is tired and drops things. */
export const TIRED_LEVEL = 25
export const DROP_CHANCE = 0.3
/** What a whole night's rest does for someone's health. */
export const HEALTH_PER_NIGHT = 20
/** How long after someone was last seen the game puts them to bed. */
export const BEDTIME_MS = 5 * MINUTE

/**
 * How rested someone is, from 0 to 100. Missing means rested. While they sleep,
 * it is what was left when they lay down, plus the rest since then.
 */
export function energyLevel(
  energy: Energy | undefined | null,
  asleepSince: number | undefined | null,
  now: number,
): number {
  if (!energy) return MAX_ENERGY
  const awakeFor = Math.max(0, (asleepSince ?? now) - energy.at)
  const left = Math.max(0, energy.level - (awakeFor / AWAKE_MS) * MAX_ENERGY)
  if (!asleepSince) return left
  const rest = (Math.max(0, now - asleepSince) / REST_MS) * MAX_ENERGY
  return Math.min(MAX_ENERGY, left + rest)
}

export const isTired = (energy: number) => energy <= TIRED_LEVEL

// Bottles

/** What the machine pays for each, as German shops do. */
export const BOTTLES: Record<BottleId, { name: string; cents: number }> = {
  can: { name: 'Can', cents: 25 },
  water: { name: 'Water bottle', cents: 15 },
  beer: { name: 'Beer bottle', cents: 8 },
}
const BOTTLE_IDS = ['can', 'water', 'beer'] as const
/** What bottles are carried in, and how many fit. A full one is swapped for the next. */
export const BAGS = [
  { name: 'Small bag', holds: 8 },
  { name: 'Big bag', holds: 20 },
  { name: 'Huge bag', holds: 40 },
] as const
export type BagSize = 0 | 1 | 2
export const MAX_BAG = BAGS[2].holds
/** What fits on something rented on top of that, while somebody rides it. */
export const ON_BOARD: Record<Kind, number> = { 'e-bike': 30, 'e-scooter': 15 }
export const roomOn = (move: string | undefined) =>
  MAX_BAG + (isKind(move) ? ON_BOARD[move] : 0)
/** How many Grandma's car takes. A day's money from the machine is a bit more. */
export const MAX_TRUNK = 80
/** How close to the machine the car has to stand to return what is in it. */
export const CAR_REACH = 30
export const REFILL_MS = 15 * MINUTE
/** The machine is full after this much, until a day after the first bottle. */
export const DAILY_CENTS = 1_500
/** How close to something in town you have to be. Browsers report late. */
export const REACH = 7

type Point = { x: number; z: number }

/** Next to bins and benches, where people leave them. All can be walked to. */
export const BOTTLE_SPOTS: ReadonlyArray<Point> = [
  { x: 42.7, z: 37.8 },
  { x: 35.7, z: 105.3 },
  { x: -18.4, z: 41.1 },
  { x: 1.1, z: 129.2 },
  { x: -36.6, z: 68 },
  { x: -13.2, z: -26.4 },
  { x: -19.9, z: 144.2 },
  { x: -69.1, z: 11.7 },
  { x: -99, z: 54.7 },
  { x: -90.3, z: 30.6 },
  { x: -49.8, z: -24.3 },
  { x: -87.7, z: -10.4 },
  { x: -48, z: 173.1 },
  { x: -70.3, z: 149 },
  { x: -125.5, z: 44.4 },
]

/** The bottle machine, outside the supermarket. */
export const MACHINE: Point = { x: -326.75, z: 228.51 }

/** The same "random" number from 0 to 1 for the same input, on every computer. */
function chance(seed: number, salt: number) {
  const value = Math.sin((seed % 86_399) * 12.9898 + salt * 78.233) * 43758.5453
  return value - Math.floor(value)
}

export const count = (bag: Bag | undefined) =>
  BOTTLE_IDS.reduce((sum, id) => sum + (bag?.[id] ?? 0), 0)
export const worth = (bag: Bag | undefined) =>
  BOTTLE_IDS.reduce((sum, id) => sum + (bag?.[id] ?? 0) * BOTTLES[id].cents, 0)

/** The smallest bag that all of them fit in. */
export const bagFor = (bottles: number): BagSize =>
  bottles <= BAGS[0].holds ? 0 : bottles <= BAGS[1].holds ? 1 : 2

/** Moves bottles from a bag into the car, as many as fit. */
export function intoTrunk(bag: Bag | undefined, trunk: Bag | undefined) {
  const left = { ...bag }
  const next = { ...trunk }
  let room = MAX_TRUNK - count(trunk)
  for (const id of BOTTLE_IDS) {
    const many = Math.max(0, Math.min(room, left[id] ?? 0))
    if (many === 0) continue
    left[id] = left[id]! - many
    next[id] = (next[id] ?? 0) + many
    room -= many
  }
  return { left, trunk: next }
}

/** The bottles at a place, or none while it is empty. */
export function bottlesAt(
  spot: number,
  emptyUntil: number | undefined,
  now: number,
): Array<BottleId> {
  if (!BOTTLE_SPOTS[spot] || (emptyUntil ?? 0) > now) return []
  const seed = (emptyUntil ?? 0) / 1000 + spot * 31
  const many = 1 + Math.floor(chance(seed, 1) * 5)
  return Array.from({ length: many }, (_, index) => {
    const roll = chance(seed, 2 + index)
    return roll < 0.3 ? 'can' : roll < 0.6 ? 'water' : 'beer'
  })
}

/** Puts bottles in a bag, as many as there is `room` for. */
export function intoBag(
  bag: Bag | undefined,
  bottles: ReadonlyArray<BottleId>,
  room: number = MAX_BAG,
): Bag {
  const next = { ...bag }
  for (const id of bottles.slice(0, Math.max(0, room - count(bag))))
    next[id] = (next[id] ?? 0) + 1
  return next
}

/**
 * Returns bottles one at a time until the machine is full, and pays in whole
 * euros. `change` is what is left over, for next time.
 */
export function cashIn(
  bag: Bag | undefined,
  {
    change,
    paid,
    now,
  }: {
    change: number | undefined
    paid: { from: number; cents: number } | undefined
    now: number
  },
) {
  const today =
    paid && now - paid.from < GAME_DAY ? paid : { from: now, cents: 0 }
  const left = { ...bag }
  let cents = 0
  for (const id of BOTTLE_IDS) {
    while (
      (left[id] ?? 0) > 0 &&
      today.cents + cents + BOTTLES[id].cents <= DAILY_CENTS
    ) {
      left[id] = left[id]! - 1
      cents += BOTTLES[id].cents
    }
  }
  const total = (change ?? 0) + cents
  return {
    left,
    cents,
    euros: Math.floor(total / 100),
    change: total % 100,
    paid: { from: today.from, cents: today.cents + cents },
  }
}

// Finds

/** What turns up in town for someone who sleeps, and what it does. */
export const FINDS: Record<FindKind, { name: string; effect: string }> = {
  rolls: { name: 'Warm rolls', effect: 'Health' },
  coffee: { name: 'Coffee, still hot', effect: 'Energy' },
  flower: { name: 'A tulip', effect: 'Health' },
  coins: { name: 'Two euros', effect: '€2' },
  box: { name: 'A very good box', effect: 'For the pet' },
  gnome: { name: 'A garden gnome', effect: 'It stays' },
}
const KINDS = Object.keys(FINDS) as Array<FindKind>
export const FIND_EVERY_MS = 90_000
export const MAX_FINDS = 6
export const MAX_PILE = 12
export const MAX_GNOMES = 8

/** All in the picture when the map opens, and none under the name of a job. */
export const FIND_SPOTS: ReadonlyArray<Point> = [
  { x: 4.3, z: 35.1 },
  { x: -18.7, z: 34.9 },
  { x: -44.3, z: 77.4 },
  { x: -69.2, z: 72.3 },
  { x: -66.5, z: 28 },
  { x: -87.5, z: 64.1 },
  { x: -18.8, z: -49.2 },
  { x: -69.8, z: 1.6 },
  { x: -86.3, z: 14.4 },
  { x: -107.7, z: 49.9 },
  { x: -66.7, z: -24.1 },
  { x: -109.5, z: 10 },
]

export type Find = Point & { number: number; kind: FindKind }

/**
 * What lies in town for a sleeper: one thing at once and one more every 90
 * seconds, up to six a night. Worked out from when they fell asleep, so nothing has to run.
 */
export function findsFor(
  asleepSince: number | undefined | null,
  found: ReadonlyArray<number> | undefined,
  now: number,
): Array<Find> {
  if (!asleepSince) return []
  const out = 1 + Math.floor((now - asleepSince) / FIND_EVERY_MS)
  const seed = asleepSince / 1000
  // 12 places and steps of 5: never twice in the same one.
  const start = Math.floor(chance(seed, 1) * FIND_SPOTS.length)
  const first = Math.floor(chance(seed, 2) * KINDS.length)
  return Array.from({ length: Math.max(0, Math.min(MAX_FINDS, out)) })
    .map((_, number) => ({
      ...FIND_SPOTS[(start + number * 5) % FIND_SPOTS.length],
      number,
      // Six in a row are all different.
      kind: KINDS[(first + number) % KINDS.length],
    }))
    .filter(({ number }) => !found?.includes(number))
}

export const isNear = (one: Point, other: Point, reach = REACH) =>
  Math.hypot(one.x - other.x, one.z - other.z) <= reach
