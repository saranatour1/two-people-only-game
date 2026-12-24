import { v } from 'convex/values'
import type { Infer } from 'convex/values'

/**
 * The rules for small misfortunes. The browser reads this file too, so nothing
 * in here may be secret. The way to a stolen bike is: only the server knows it.
 */

const MINUTE = 60_000

const begun = { id: v.string(), startedAt: v.number(), endsAt: v.number() }

/** What is going on right now, one thing at a time. */
export const troubleValidator = v.union(
  v.object({
    ...begun,
    kind: v.literal('wallet'),
    /** Which of WALLET_PLACES it lies at, and who it belongs to. */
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
    /** The puddles that are still there, by number. */
    puddles: v.array(v.number()),
  }),
  v.object({ ...begun, kind: v.literal('parcel'), owner: v.string() }),
  v.object({
    ...begun,
    kind: v.literal('complaint'),
    /** Which of COMPLAINTS it is, or the music. */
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

/** A bike that is not where it belongs. */
export const bikeValidator = v.object({
  id: v.string(),
  /** Two clues, and then the place where it is for sale. */
  route: v.array(v.string()),
  /** How many of those the players know. */
  known: v.number(),
  /** Theirs again, and on its way home. */
  back: v.boolean(),
  /** Where it was last put down. The place it was found at when missing. */
  at: v.optional(spotValidator),
})
export type StolenBike = Infer<typeof bikeValidator>

/** What a flat stores for small misfortunes. Every field must be optional. */
export const home = v.object({
  now: v.optional(troubleValidator),
  /** The last thing that happened, so that it is not next as well. */
  last: v.optional(v.string()),
  /** Missing while the bike is locked up in front of the house. */
  bike: v.optional(bikeValidator),
  /** How many more thieves the better lock keeps off. */
  lock: v.optional(v.number()),
  /** What both players are told, for a few seconds. */
  said: v.optional(v.object({ text: v.string(), at: v.number() })),
})

/** What a player takes along to their next flat for small misfortunes. */
export const keeps = v.object({})

/** How long each waits for someone to do something about it. */
export const LASTS_MS = {
  wallet: 20 * MINUTE,
  leak: 5 * MINUTE,
  parcel: 20 * MINUTE,
  complaint: 3 * MINUTE,
  scam: 10 * MINUTE,
} as const satisfies Record<Trouble['kind'], number>
/** Only who was there this long before the end, and still is, pays for it. */
export const PRESENT_BEFORE_END_MS = MINUTE
/** After this the lost property office brings the bike back. */
export const STOLEN_BIKE_RETURNS_MS = 60 * MINUTE

export const WALLET_PLACES = ['market', 'square', 'corner', 'lane'] as const
export const CLUES = ['bell', 'flyer', 'basket'] as const
export const HIDEOUTS = ['yard', 'alley', 'corner'] as const
/** The townspeople who lose wallets and wait for parcels. */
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

/** `random` is always a number from 0 to 1, as Math.random gives it. */
export const pickOne = <T>(list: ReadonlyArray<T>, random: number): T =>
  list[Math.min(list.length - 1, Math.floor(random * list.length))]

/**
 * What happens next, or null when nothing fits. The bike has a trouble of its
 * own, so that other things can go wrong while it is gone.
 */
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

/** Starts a trouble. `roll` gives a new random number every time. */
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

/** Nothing else brings the caretaker up the stairs so fast. */
export const beginAboutMusic = (id: string, now: number): Trouble => ({
  id,
  startedAt: now,
  endsAt: now + LASTS_MS.complaint,
  kind: 'complaint',
  about: 'music',
})

/** Two different clues, and then the place where the bike is. */
export function bikeRoute(roll: () => number): Array<string> {
  const first = pickOne(CLUES, roll())
  const rest = CLUES.filter((clue) => clue !== first)
  return [first, pickOne(rest, roll()), pickOne(HIDEOUTS, roll())]
}

/** The places of a stolen bike that the players may know about. */
export const knownPlaces = ({ route, known }: StolenBike) =>
  route.slice(0, known)
export const isFound = ({ route, known }: StolenBike) => known >= route.length

/** Honesty pays about a third. */
export const finderReward = (cash: number) => Math.round(cash / 3)

/** What a flat can pay, so that its wallet never goes below 0. */
export const payable = (wallet: number, amount: number) =>
  Math.max(0, Math.min(wallet, amount))

/** The puddle by the sink comes back for as long as the water runs. */
export const canMop = (leak: Leak, puddle: number) =>
  leak.puddles.includes(puddle) && !(leak.open && puddle === 0)
export const isDry = (leak: Leak) => !leak.open && leak.puddles.length === 0

export const parcelTip = (random: number) => 6 + Math.floor(random * 5)

/** What is in somebody else's parcel. Money, food for the pet, or nothing. */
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

/** What the caretaker does with an answer, and what it costs. */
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

/** How playing along with a scammer ends. */
export const scamOutcome = (random: number) =>
  random < 0.45 ? 8 : random < 0.85 ? 0 : -10

/** Taking your own bike back without paying: did anyone see it? */
export const isTheftSeen = (random: number) => random < 0.4

/** Somewhere in town, for a bike that was put down. */
export const isInTown = ({ x, z, turn }: Infer<typeof spotValidator>) =>
  Number.isFinite(turn) && x >= -650 && x <= 105 && z >= -212 && z <= 292
