import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import { FASTER_ASLEEP, GAME_DAY, GAME_HOUR, gainedSince } from './clock.ts'
import type { Clock } from './clock.ts'
import { kindOf } from './rental.ts'
import type { Kind } from './rental.ts'
import { habitsValidator, nightValidator } from './sleepwalk.ts'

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
  v.literal('pretzel'),
  v.literal('heart'),
  v.literal('honey'),
  v.literal('cake'),
  v.literal('cocoa'),
  v.literal('teddy'),
  v.literal('socks'),
  v.literal('balloon'),
  v.literal('umbrella'),
  v.literal('ticket'),
)
const energyValidator = v.object({ level: v.number(), at: v.number() })

export const sleeperValidator = v.object({
  energy: v.optional(energyValidator),
  bag: v.optional(bagValidator),
  found: v.optional(v.array(v.number())),
  pile: v.optional(v.array(findKind)),
  slept: v.optional(v.object({ from: v.number(), to: v.number() })),
  skippedMs: v.optional(v.number()),
  habits: v.optional(habitsValidator),
  night: v.optional(nightValidator),
})

export const home = v.object({
  players: v.optional(v.record(v.id('users'), sleeperValidator)),
  emptyUntil: v.optional(v.record(v.string(), v.number())),
  trunk: v.optional(bagValidator),
  change: v.optional(v.number()),
  paid: v.optional(v.object({ from: v.number(), cents: v.number() })),
  gnomes: v.optional(v.number()),
})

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
export const AWAKE_MS = 16 * GAME_HOUR
const REST_MS = 10 * MINUTE
const RESTS_FASTER = 10
export const TIRED_LEVEL = 25
export const DROP_CHANCE = 0.3
export const HEALTH_PER_NIGHT = 20
export const PUT_TO_BED_AFTER_MS = 5 * MINUTE

export const skippedAsleep = (
  sleeper: Sleeper | undefined | null,
  asleepSince: number | undefined | null,
  clock: Clock | undefined | null,
  now: number,
) =>
  asleepSince
    ? (sleeper?.skippedMs ?? 0) + gainedSince(clock, asleepSince, now)
    : 0

export const lastSleepLasted = ({ slept, skippedMs = 0 }: Sleeper) =>
  slept ? slept.to - slept.from + skippedMs : 0

export function energyLevel(
  energy: Energy | undefined | null,
  asleepSince: number | undefined | null,
  now: number,
  skippedMs = 0,
): number {
  if (!energy) return MAX_ENERGY
  const awakeFor = Math.max(0, (asleepSince ?? now) - energy.at)
  const left = Math.max(0, energy.level - (awakeFor / AWAKE_MS) * MAX_ENERGY)
  if (!asleepSince) return left
  const extraMs = (skippedMs / (FASTER_ASLEEP - 1)) * (RESTS_FASTER - 1)
  const rest =
    ((Math.max(0, now - asleepSince) + extraMs) / REST_MS) * MAX_ENERGY
  return Math.min(MAX_ENERGY, left + rest)
}

export const isTired = (energy: number) => energy <= TIRED_LEVEL

export const BOTTLES: Record<BottleId, { name: string; cents: number }> = {
  can: { name: 'Can', cents: 25 },
  water: { name: 'Water bottle', cents: 15 },
  beer: { name: 'Beer bottle', cents: 8 },
}
const BOTTLE_IDS = ['can', 'water', 'beer'] as const
export const BAGS = [
  { name: 'Small bag', holds: 8 },
  { name: 'Big bag', holds: 20 },
  { name: 'Huge bag', holds: 40 },
] as const
export type BagSize = 0 | 1 | 2
export const MAX_BAG = BAGS[2].holds
export const EXTRA_ROOM_WHILE_RIDING: Record<Kind, number> = {
  'e-bike': 30,
  'e-scooter': 15,
  bike: 15,
}
export function roomOn(move: string | undefined) {
  const kind = kindOf(move)
  return MAX_BAG + (kind ? EXTRA_ROOM_WHILE_RIDING[kind] : 0)
}
export const TRUNK_HOLDS = 80
export const CAR_REACH_M = 30
export const REFILL_MS = 15 * MINUTE
export const MACHINE_FULL_AT_CENTS = 1_500
export const REACH_IN_TOWN_M = 7

type Point = { x: number; z: number }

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

export const BOTTLE_MACHINE: Point = { x: -326.75, z: 228.51 }

function steadyRandom(seed: number, salt: number) {
  const value = Math.sin((seed % 86_399) * 12.9898 + salt * 78.233) * 43758.5453
  return value - Math.floor(value)
}

export const count = (bag: Bag | undefined) =>
  BOTTLE_IDS.reduce((sum, id) => sum + (bag?.[id] ?? 0), 0)
export const worth = (bag: Bag | undefined) =>
  BOTTLE_IDS.reduce((sum, id) => sum + (bag?.[id] ?? 0) * BOTTLES[id].cents, 0)

export const bagFor = (bottles: number): BagSize =>
  bottles <= BAGS[0].holds ? 0 : bottles <= BAGS[1].holds ? 1 : 2

export function intoTrunk(bag: Bag | undefined, trunk: Bag | undefined) {
  const left = { ...bag }
  const next = { ...trunk }
  let room = TRUNK_HOLDS - count(trunk)
  for (const id of BOTTLE_IDS) {
    const many = Math.max(0, Math.min(room, left[id] ?? 0))
    if (many === 0) continue
    left[id] = left[id]! - many
    next[id] = (next[id] ?? 0) + many
    room -= many
  }
  return { left, trunk: next }
}

export function bottlesAt(
  spot: number,
  emptyUntil: number | undefined,
  now: number,
): Array<BottleId> {
  if (!BOTTLE_SPOTS[spot] || (emptyUntil ?? 0) > now) return []
  const seed = (emptyUntil ?? 0) / 1000 + spot * 31
  const many = 1 + Math.floor(steadyRandom(seed, 1) * 5)
  return Array.from({ length: many }, (_, index) => {
    const roll = steadyRandom(seed, 2 + index)
    return roll < 0.3 ? 'can' : roll < 0.6 ? 'water' : 'beer'
  })
}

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

export const withOwnEmpty = (bag: Bag | undefined, bottle: BottleId): Bag =>
  intoBag(bag, [bottle], Infinity)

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
      today.cents + cents + BOTTLES[id].cents <= MACHINE_FULL_AT_CENTS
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

export const FINDS: Record<
  FindKind,
  {
    name: string
    effect: string
    health?: number
    energy?: number
    money?: number
  }
> = {
  rolls: { name: 'Warm rolls', effect: 'Health', health: 10 },
  coffee: { name: 'Coffee, still hot', effect: 'Energy', energy: 20 },
  flower: { name: 'A tulip', effect: 'Health', health: 5 },
  coins: { name: 'Two euros', effect: '€2', money: 2 },
  box: { name: 'A very good box', effect: 'For the pet' },
  gnome: { name: 'A garden gnome', effect: 'It stays' },
  pretzel: { name: 'A giant pretzel', effect: 'Health', health: 10 },
  heart: { name: 'A gingerbread heart', effect: 'Health', health: 5 },
  honey: { name: 'Honey from the heath', effect: 'Health', health: 10 },
  cake: { name: 'Half a cake', effect: 'Health', health: 10 },
  cocoa: { name: 'Hot chocolate', effect: 'Energy', energy: 15 },
  teddy: { name: 'A teddy with one eye', effect: 'Energy', energy: 10 },
  socks: { name: 'Wool socks, both of them', effect: 'Health', health: 5 },
  balloon: { name: 'A runaway balloon', effect: 'Health', health: 5 },
  umbrella: { name: 'Somebody’s umbrella', effect: 'Health', health: 5 },
  ticket: { name: 'A winning scratch card', effect: '€5', money: 5 },
}
export const FIND_EVERY_MS = 90_000
export const MAX_PILE = 12
export const MAX_GNOMES = 8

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

export const FAR_SPOTS: ReadonlyArray<Point> = [
  { x: 78.4, z: 207.3 },
  { x: 65.4, z: -147.6 },
  { x: -28.6, z: 188.9 },
  { x: -29.4, z: 141.6 },
  { x: -52.6, z: 73.6 },
  { x: -86.2, z: 161.2 },
  { x: -86.4, z: 2.1 },
  { x: -87.1, z: -196.1 },
  { x: -89.8, z: -92.9 },
  { x: -117.4, z: 180.7 },
  { x: -137.3, z: -149.7 },
  { x: -176.1, z: 210.9 },
  { x: -256.3, z: 153.7 },
  { x: -370.8, z: 275 },
  { x: -513, z: 272 },
  { x: -540.6, z: 224.4 },
]

const ROUNDS: ReadonlyArray<{
  spots: ReadonlyArray<Point>
  kinds: ReadonlyArray<FindKind>
  spotStep: number
  kindStep: number
}> = [
  {
    spots: FIND_SPOTS,
    kinds: ['rolls', 'coffee', 'flower', 'coins', 'box', 'gnome'],
    spotStep: 5,
    kindStep: 1,
  },
  {
    spots: FAR_SPOTS,
    kinds: [
      'pretzel',
      'heart',
      'honey',
      'cake',
      'cocoa',
      'teddy',
      'socks',
      'balloon',
      'umbrella',
      'ticket',
    ],
    spotStep: 5,
    kindStep: 3,
  },
]
const FINDS_A_ROUND = 6
export const MAX_FINDS = ROUNDS.length * FINDS_A_ROUND

export type Find = Point & { number: number; kind: FindKind }

export function findsFor(
  asleepSince: number | undefined | null,
  found: ReadonlyArray<number> | undefined,
  now: number,
): Array<Find> {
  if (!asleepSince) return []
  const out = 1 + Math.floor((now - asleepSince) / FIND_EVERY_MS)
  const seed = asleepSince / 1000
  const starts = ROUNDS.map(({ spots, kinds }, round) => ({
    spot: Math.floor(steadyRandom(seed, round * 2 + 1) * spots.length),
    kind: Math.floor(steadyRandom(seed, round * 2 + 2) * kinds.length),
  }))
  return Array.from(
    { length: Math.max(0, Math.min(FINDS_A_ROUND, out)) },
    (_, turn) =>
      ROUNDS.map(({ spots, kinds, spotStep, kindStep }, round) => ({
        ...spots[(starts[round].spot + turn * spotStep) % spots.length],
        number: round * FINDS_A_ROUND + turn,
        kind: kinds[(starts[round].kind + turn * kindStep) % kinds.length],
      })),
  )
    .flat()
    .filter(({ number }) => !found?.includes(number))
}

export const isNear = (one: Point, other: Point, reach = REACH_IN_TOWN_M) =>
  Math.hypot(one.x - other.x, one.z - other.z) <= reach
