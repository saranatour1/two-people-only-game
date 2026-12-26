import { v } from 'convex/values'
import type { Infer } from 'convex/values'

const MINUTE = 60_000

const begun = {
  id: v.string(),
  startedAt: v.optional(v.number()),
  endsAt: v.number(),
}

export const troubleValidator = v.union(
  v.object({
    ...begun,
    kind: v.literal('wallet'),
    place: v.string(),
    owner: v.string(),
    cash: v.number(),
    detail: v.number(),
    found: v.boolean(),
  }),
  v.object({
    ...begun,
    kind: v.literal('leak'),
    open: v.boolean(),
    puddles: v.array(v.number()),
  }),
  v.object({ ...begun, kind: v.literal('parcel'), owner: v.string() }),
  v.object({
    ...begun,
    kind: v.literal('complaint'),
    about: v.union(v.number(), v.literal('music')),
  }),
  v.object({ ...begun, kind: v.literal('scam'), asks: v.number() }),
)
export type Trouble = Infer<typeof troubleValidator>
export type TroubleKind = Trouble['kind'] | 'bike'
type Of<Kind extends Trouble['kind']> = Extract<Trouble, { kind: Kind }>
export type Leak = Of<'leak'>

const spotValidator = v.object({
  x: v.number(),
  z: v.number(),
  turn: v.number(),
})

export const bikeValidator = v.object({
  id: v.string(),
  route: v.array(v.string()),
  known: v.number(),
  back: v.boolean(),
  at: v.optional(spotValidator),
})
export type StolenBike = Infer<typeof bikeValidator>

export const home = v.object({
  now: v.optional(troubleValidator),
  last: v.optional(v.string()),
  bike: v.optional(bikeValidator),
  lock: v.optional(v.number()),
  said: v.optional(v.object({ text: v.string(), at: v.number() })),
})

export const keeps = v.object({})

export const LASTS_MS = {
  wallet: 20 * MINUTE,
  leak: 5 * MINUTE,
  parcel: 20 * MINUTE,
  complaint: 3 * MINUTE,
  scam: 10 * MINUTE,
} as const satisfies Record<Trouble['kind'], number>
export const PRESENT_BEFORE_END_MS = MINUTE
export const STOLEN_BIKE_RETURNS_MS = 60 * MINUTE

export const WALLET_PLACES = ['market', 'square', 'corner', 'lane'] as const
export const CLUES = ['bell', 'flyer', 'basket'] as const
export const HIDEOUTS = ['yard', 'alley', 'corner'] as const
export const WALLET_AND_PARCEL_OWNERS = [
  'baker',
  'barista',
  'founder',
  'collector',
  'tinkerer',
  'dogwalker',
  'pharmacist',
  'student',
] as const
export const PUDDLES = 4

export const PLUMBER_PRICE = 20
export const LEAK_BILL = 30
export const BIKE_PRICE = 25
export const LOCK_PRICE = 30
export const LOCK_LASTS = 3
export const APOLOGY_PRICE = 5
export const PET_FEE = 10
export const ARGUE_PAYS = 8
export const ARGUE_FINE = 15
export const NOTE_FINE = 8

export const DETAILS = [
  'Also inside: nine loyalty cards, all with one stamp.',
  'Also inside: a photo of a hedge. On the back it says “ours”.',
  'Also inside: a receipt for the wallet. It cost more than what is in it.',
  'Also inside: a note that says “do not lose this again”.',
] as const

export const COMPLAINTS = [
  'Somebody put a pizza box in the paper bin. The box had seen pizza.',
  'There was footwork at 13:20. Quiet hours start at 13:00.',
  'Your doormat is three centimetres over the line. I have the photos.',
  'Somebody has been breathing on the banister.',
] as const
const ABOUT_MUSIC = 'I can hear your music in the cellar. The cellar is locked.'
export const complaint = ({ about }: Of<'complaint'>) =>
  about === 'music' ? ABOUT_MUSIC : COMPLAINTS[about]

export const pickOne = <T>(list: ReadonlyArray<T>, random: number): T =>
  list[Math.min(list.length - 1, Math.floor(random * list.length))]

export function nextKind(
  state: { busy: boolean; bikeGone: boolean; last: string | undefined },
  random: number,
): TroubleKind | null {
  const kinds: Array<TroubleKind> = state.busy
    ? []
    : ['wallet', 'leak', 'parcel', 'complaint', 'scam']
  if (!state.bikeGone) kinds.push('bike')
  const fresh = kinds.filter((kind) => kind !== state.last)
  return fresh.length ? pickOne(fresh, random) : null
}

export function beginTrouble(
  kind: Trouble['kind'],
  { id, now, roll }: { id: string; now: number; roll: () => number },
): Trouble {
  const base = { id, startedAt: now, endsAt: now + LASTS_MS[kind] }
  switch (kind) {
    case 'wallet':
      return {
        ...base,
        kind,
        place: pickOne(WALLET_PLACES, roll()),
        owner: pickOne(WALLET_AND_PARCEL_OWNERS, roll()),
        cash: 18 + Math.floor(roll() * 21),
        detail: Math.floor(roll() * DETAILS.length),
        found: false,
      }
    case 'leak':
      return {
        ...base,
        kind,
        open: true,
        puddles: Array.from({ length: PUDDLES }, (_, index) => index),
      }
    case 'parcel':
      return { ...base, kind, owner: pickOne(WALLET_AND_PARCEL_OWNERS, roll()) }
    case 'complaint':
      return { ...base, kind, about: Math.floor(roll() * COMPLAINTS.length) }
    case 'scam':
      return { ...base, kind, asks: 18 + Math.floor(roll() * 8) }
  }
}

export const beginAboutMusic = (id: string, now: number): Trouble => ({
  id,
  startedAt: now,
  endsAt: now + LASTS_MS.complaint,
  kind: 'complaint',
  about: 'music',
})

export function bikeRoute(roll: () => number): Array<string> {
  const first = pickOne(CLUES, roll())
  const rest = CLUES.filter((clue) => clue !== first)
  return [first, pickOne(rest, roll()), pickOne(HIDEOUTS, roll())]
}

export const knownPlaces = ({ route, known }: StolenBike) =>
  route.slice(0, known)
export const isFound = ({ route, known }: StolenBike) => known >= route.length

export const finderReward = (cash: number) => Math.round(cash / 3)

export const payable = (wallet: number, amount: number) =>
  Math.max(0, Math.min(wallet, amount))

export const canMop = (leak: Leak, puddle: number) =>
  leak.puddles.includes(puddle) && !(leak.open && puddle === 0)
export const isDry = (leak: Leak) => !leak.open && leak.puddles.length === 0

export const parcelTip = (random: number) => 6 + Math.floor(random * 5)

export const PARCEL_CONTENTS = [
  { what: 'eleven modem cables. You sold them', money: 11 },
  { what: 'a tin of tuna, somehow', item: 'tuna' },
  { what: 'a garden gnome with your face. You put it back' },
  { what: 'a chicken stew pouch', item: 'stew' },
  { what: 'one very rare trading card. You sold it as a bookmark', money: 9 },
] as const satisfies ReadonlyArray<{
  what: string
  money?: number
  item?: string
}>

export type Answer = 'sorry' | 'partner' | 'pet' | 'argue'

export function caretakersVerdict(
  answer: Answer,
  random: number,
): { money: number; won: boolean } {
  switch (answer) {
    case 'sorry':
      return { money: -APOLOGY_PRICE, won: true }
    case 'partner':
      return { money: 0, won: true }
    case 'pet':
      return random < 0.5
        ? { money: 0, won: true }
        : { money: -PET_FEE, won: false }
    case 'argue':
      return random < 0.35
        ? { money: ARGUE_PAYS, won: true }
        : { money: -ARGUE_FINE, won: false }
  }
}

export const scamOutcome = (random: number) =>
  random < 0.45 ? 8 : random < 0.85 ? 0 : -10

export const isTheftSeen = (random: number) => random < 0.4

export const isInTown = ({ x, z, turn }: Infer<typeof spotValidator>) =>
  Number.isFinite(turn) && x >= -650 && x <= 105 && z >= -212 && z <= 292
