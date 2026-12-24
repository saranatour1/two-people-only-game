import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import { hourAt } from './clock.ts'

/** Fishing in the Böhme: where, what bites, and what the pet thinks of it. */

/** A place on the bank with room for two, side by side. */
export type Water = {
  id: string
  name: string
  /** Both of them look this way. */
  turn: number
  stands: readonly [
    { readonly x: number; readonly z: number },
    { readonly x: number; readonly z: number },
  ]
  /** How far out there is water in front of both, in metres. */
  far: number
}

/**
 * To fish somewhere else, such as in a lake, add it here. A test checks that
 * both can stand there and that every cast lands in the water.
 */
export const WATERS = [
  {
    id: 'town',
    name: 'Böhme, near home',
    turn: 3.09,
    stands: [
      { x: 73.9, z: -17.9 },
      { x: 71.5, z: -18 },
    ],
    far: 15,
  },
  {
    id: 'meadow',
    name: 'Böhme, in the meadow',
    turn: 0.36,
    stands: [
      { x: 76.9, z: 210.1 },
      { x: 74.6, z: 210.9 },
    ],
    far: 15,
  },
  {
    id: 'mill',
    name: 'Böhme, by the road',
    turn: 1.48,
    stands: [
      { x: -102.8, z: 97.4 },
      { x: -102.8, z: 99.9 },
    ],
    far: 13,
  },
] as const satisfies ReadonlyArray<Water>
export type WaterId = (typeof WATERS)[number]['id']
export const waterIdValidator = v.union(
  ...WATERS.map(({ id }) => v.literal(id)),
)
export const findWater = (id: WaterId): Water =>
  WATERS.find((water) => water.id === id)!

/** The shortest cast, in metres. */
export const NEAREST = 4
export const castTo = ({ far }: Water, power: number) =>
  NEAREST + (far - NEAREST) * power

export type Pace = 'slow' | 'steady' | 'quick'

type Kind = {
  name: string
  german: string
  /** From the smallest to the largest that anybody pulls out, in centimetres. */
  cm: readonly [number, number]
  /** Grams for every cubic decimetre of length: 5 for an eel, 18 for a carp. */
  stout: number
  /** How hard it fights, from 0 to 1. */
  pull: number
  /** Quick ones dart about, and slow ones lean on the line. */
  pace?: Pace
  /** How often it bites, next to the others. */
  often: number
  /** Only while it is dark, or mostly far out. */
  night?: true
  deep?: true
  /** Where it bites more than anywhere else. */
  home?: WaterId
  /** Salmon and trout, which fall for a fly. */
  noble?: true
  /** The salmon among them only come up a clean river. */
  salmon?: true
  /** Nothing that anybody would eat. */
  junk?: true
  /** What the depot gives you for it, in euros. */
  pays?: number
  says: string
}

export const CATCHES = {
  // Everywhere, all day.
  roach: {
    name: 'Roach',
    german: 'Plötze',
    cm: [12, 38],
    stout: 11,
    pull: 0.15,
    often: 12,
    says: 'The fish everybody catches first.',
  },
  perch: {
    name: 'Perch',
    german: 'Flussbarsch',
    cm: [12, 46],
    stout: 13,
    pull: 0.3,
    often: 11,
    says: 'Striped like pyjamas, and just as spiky.',
  },
  rudd: {
    name: 'Rudd',
    german: 'Rotfeder',
    cm: [12, 36],
    stout: 12,
    pull: 0.18,
    often: 8,
    says: 'A roach that dressed up.',
  },
  bleak: {
    name: 'Bleak',
    german: 'Ukelei',
    cm: [8, 19],
    stout: 7,
    pull: 0.03,
    pace: 'quick',
    often: 7,
    says: 'Mostly shine.',
  },
  dace: {
    name: 'Dace',
    german: 'Hasel',
    cm: [12, 28],
    stout: 9,
    pull: 0.12,
    pace: 'quick',
    often: 7,
    says: 'German for hazel. Nobody knows why.',
  },
  gudgeon: {
    name: 'Gudgeon',
    german: 'Gründling',
    cm: [8, 17],
    stout: 9,
    pull: 0.03,
    often: 7,
    says: 'Small, and very sure of itself.',
  },
  chub: {
    name: 'Chub',
    german: 'Döbel',
    cm: [20, 62],
    stout: 12,
    pull: 0.45,
    often: 7,
    says: 'Eats everything. Even cherries.',
  },
  ruffe: {
    name: 'Ruffe',
    german: 'Kaulbarsch',
    cm: [8, 20],
    stout: 12,
    pull: 0.05,
    often: 5,
    says: 'All spikes and no manners.',
  },
  bream: {
    name: 'Bream',
    german: 'Brachse',
    cm: [25, 68],
    stout: 12,
    pull: 0.4,
    pace: 'slow',
    often: 6,
    deep: true,
    says: 'As flat as a plate.',
  },
  'silver-bream': {
    name: 'White bream',
    german: 'Güster',
    cm: [14, 34],
    stout: 12,
    pull: 0.2,
    pace: 'slow',
    often: 5,
    says: 'Often called a small bream. It minds.',
  },
  // The small ones at the bank.
  minnow: {
    name: 'Minnow',
    german: 'Elritze',
    cm: [5, 11],
    stout: 9,
    pull: 0.01,
    pace: 'quick',
    often: 4,
    home: 'town',
    says: 'How did it get that hook in its mouth?',
  },
  stickleback: {
    name: 'Stickleback',
    german: 'Stichling',
    cm: [4, 9],
    stout: 9,
    pull: 0.01,
    often: 4,
    home: 'mill',
    says: 'The father looks after the children.',
  },
  bullhead: {
    name: 'Bullhead',
    german: 'Groppe',
    cm: [7, 15],
    stout: 12,
    pull: 0.02,
    often: 3,
    home: 'town',
    says: 'More head than fish.',
  },
  loach: {
    name: 'Stone loach',
    german: 'Bachschmerle',
    cm: [7, 15],
    stout: 7,
    pull: 0.02,
    often: 3,
    home: 'town',
    says: 'Has a moustache and hides under stones.',
  },
  bitterling: {
    name: 'Bitterling',
    german: 'Bitterling',
    cm: [4, 9],
    stout: 12,
    pull: 0.01,
    often: 2,
    home: 'mill',
    says: 'Leaves its eggs with a mussel.',
  },
  'spined-loach': {
    name: 'Spined loach',
    german: 'Steinbeißer',
    cm: [6, 13],
    stout: 6,
    pull: 0.01,
    often: 2,
    home: 'meadow',
    says: 'German for stone biter. It only spits them out.',
  },
  weatherfish: {
    name: 'Weatherfish',
    german: 'Schlammpeitzger',
    cm: [14, 30],
    stout: 5,
    pull: 0.1,
    pace: 'slow',
    often: 2,
    home: 'mill',
    says: 'Gets nervous before a storm, like some people.',
  },
  smelt: {
    name: 'Smelt',
    german: 'Stint',
    cm: [10, 26],
    stout: 6,
    pull: 0.05,
    often: 2.5,
    home: 'meadow',
    says: 'Smells of cucumber. Really.',
  },
  // Clear, fast water.
  'brown-trout': {
    name: 'Brown trout',
    german: 'Bachforelle',
    cm: [20, 58],
    stout: 11,
    pull: 0.55,
    pace: 'quick',
    often: 5,
    noble: true,
    home: 'town',
    says: 'Red dots with white rings, like a ladybird’s dream.',
  },
  'rainbow-trout': {
    name: 'Rainbow trout',
    german: 'Regenbogenforelle',
    cm: [22, 66],
    stout: 12,
    pull: 0.6,
    pace: 'quick',
    often: 4,
    noble: true,
    home: 'town',
    says: 'It jumps, and it knows how good it looks.',
  },
  'brook-trout': {
    name: 'Brook trout',
    german: 'Bachsaibling',
    cm: [18, 48],
    stout: 11,
    pull: 0.45,
    pace: 'quick',
    often: 2,
    noble: true,
    home: 'town',
    says: 'Came over from America and stayed.',
  },
  grayling: {
    name: 'Grayling',
    german: 'Äsche',
    cm: [20, 50],
    stout: 9,
    pull: 0.4,
    pace: 'quick',
    often: 3,
    home: 'town',
    says: 'That fin is a sail. It smells of thyme.',
  },
  barbel: {
    name: 'Barbel',
    german: 'Barbe',
    cm: [30, 80],
    stout: 9,
    pull: 0.75,
    pace: 'quick',
    often: 2.5,
    deep: true,
    home: 'town',
    says: 'Four whiskers and a very strong opinion.',
  },
  nase: {
    name: 'Nase',
    german: 'Nase',
    cm: [22, 50],
    stout: 10,
    pull: 0.35,
    often: 2.5,
    home: 'town',
    says: 'German for nose. You can see why.',
  },
  'sea-trout': {
    name: 'Sea trout',
    german: 'Meerforelle',
    cm: [40, 92],
    stout: 11,
    pull: 0.85,
    pace: 'quick',
    often: 1,
    noble: true,
    salmon: true,
    deep: true,
    home: 'town',
    says: 'It swam up here from the North Sea to meet you.',
  },
  salmon: {
    name: 'Salmon',
    german: 'Lachs',
    cm: [60, 118],
    stout: 10,
    pull: 0.95,
    pace: 'quick',
    often: 0.8,
    noble: true,
    salmon: true,
    deep: true,
    home: 'town',
    says: 'Nobody will believe this one.',
  },
  'pink-salmon': {
    name: 'Pink salmon',
    german: 'Buckellachs',
    cm: [38, 72],
    stout: 12,
    pull: 0.7,
    pace: 'quick',
    often: 1,
    noble: true,
    salmon: true,
    deep: true,
    home: 'town',
    says: 'From the Pacific. It must have missed a turning.',
  },
  huchen: {
    name: 'Danube salmon',
    german: 'Huchen',
    cm: [60, 135],
    stout: 9,
    pull: 1,
    pace: 'quick',
    often: 0.4,
    noble: true,
    salmon: true,
    deep: true,
    home: 'meadow',
    says: 'The Danube is 600 kilometres away. It does not want to talk about it.',
  },
  // Slow water and weeds.
  carp: {
    name: 'Carp',
    german: 'Schuppenkarpfen',
    cm: [35, 98],
    stout: 18,
    pull: 0.8,
    pace: 'slow',
    often: 3,
    deep: true,
    home: 'mill',
    says: 'Old, round and in no hurry at all.',
  },
  'mirror-carp': {
    name: 'Mirror carp',
    german: 'Spiegelkarpfen',
    cm: [35, 98],
    stout: 19,
    pull: 0.8,
    pace: 'slow',
    often: 2,
    deep: true,
    home: 'mill',
    says: 'Ran out of scales halfway.',
  },
  tench: {
    name: 'Tench',
    german: 'Schleie',
    cm: [22, 62],
    stout: 15,
    pull: 0.5,
    pace: 'slow',
    often: 3.5,
    home: 'mill',
    says: 'Olive green, and as slippery as soap.',
  },
  'crucian-carp': {
    name: 'Crucian carp',
    german: 'Karausche',
    cm: [14, 42],
    stout: 18,
    pull: 0.35,
    pace: 'slow',
    often: 3,
    home: 'mill',
    says: 'Lives through winters without any air.',
  },
  'grass-carp': {
    name: 'Grass carp',
    german: 'Graskarpfen',
    cm: [45, 108],
    stout: 12,
    pull: 0.85,
    pace: 'quick',
    often: 1.2,
    deep: true,
    home: 'mill',
    says: 'A vegetarian who weighs as much as a dog.',
  },
  goldfish: {
    name: 'Goldfish',
    german: 'Goldfisch',
    cm: [8, 30],
    stout: 17,
    pull: 0.1,
    pace: 'slow',
    often: 1.2,
    home: 'mill',
    says: 'Somebody’s. It has done well for itself.',
  },
  koi: {
    name: 'Koi',
    german: 'Koi',
    cm: [30, 84],
    stout: 15,
    pull: 0.6,
    pace: 'slow',
    often: 0.5,
    home: 'mill',
    says: 'Worth more than the sofa. Someone is looking for it.',
  },
  'pumpkin-seed': {
    name: 'Pumpkinseed',
    german: 'Sonnenbarsch',
    cm: [7, 20],
    stout: 17,
    pull: 0.08,
    often: 2,
    home: 'mill',
    says: 'Named after a snack, dressed for a party.',
  },
  // Those that eat the others.
  pike: {
    name: 'Pike',
    german: 'Hecht',
    cm: [40, 128],
    stout: 7,
    pull: 0.9,
    pace: 'quick',
    often: 3.5,
    home: 'meadow',
    says: 'Seven hundred teeth. Mind your fingers.',
  },
  zander: {
    name: 'Zander',
    german: 'Zander',
    cm: [35, 98],
    stout: 9,
    pull: 0.65,
    often: 3,
    deep: true,
    home: 'meadow',
    says: 'Its eyes glow, and it stares.',
  },
  asp: {
    name: 'Asp',
    german: 'Rapfen',
    cm: [35, 88],
    stout: 9,
    pull: 0.7,
    pace: 'quick',
    often: 2,
    deep: true,
    home: 'meadow',
    says: 'A peaceful family, and then there is this one.',
  },
  ide: {
    name: 'Ide',
    german: 'Aland',
    cm: [22, 62],
    stout: 13,
    pull: 0.4,
    often: 3,
    home: 'meadow',
    says: 'Shy. You were very quiet.',
  },
  sturgeon: {
    name: 'Sturgeon',
    german: 'Stör',
    cm: [60, 168],
    stout: 5,
    pull: 1,
    pace: 'slow',
    often: 0.35,
    deep: true,
    home: 'meadow',
    says: 'Its family is older than the dinosaurs.',
  },
  // At night.
  eel: {
    name: 'Eel',
    german: 'Aal',
    cm: [35, 98],
    stout: 1.8,
    pull: 0.6,
    often: 7,
    night: true,
    says: 'Try holding it. Go on.',
  },
  'brown-bullhead': {
    name: 'Brown bullhead',
    german: 'Zwergwels',
    cm: [14, 36],
    stout: 13,
    pull: 0.25,
    pace: 'slow',
    often: 3,
    night: true,
    home: 'mill',
    says: 'A catfish for a small flat.',
  },
  burbot: {
    name: 'Burbot',
    german: 'Quappe',
    cm: [22, 72],
    stout: 7,
    pull: 0.4,
    pace: 'slow',
    often: 5,
    night: true,
    says: 'The only cod that never saw the sea.',
  },
  catfish: {
    name: 'Catfish',
    german: 'Wels',
    cm: [70, 195],
    stout: 7,
    pull: 1,
    pace: 'slow',
    often: 2.5,
    night: true,
    deep: true,
    home: 'meadow',
    says: 'Has whiskers. Your pet is related to it, by name.',
  },
  lamprey: {
    name: 'Brook lamprey',
    german: 'Bachneunauge',
    cm: [10, 19],
    stout: 1.7,
    pull: 0.03,
    often: 2,
    night: true,
    home: 'town',
    says: 'Nine eyes, says the name. It has two.',
  },
  // What people throw in.
  boot: {
    name: 'Rubber boot',
    german: 'Gummistiefel',
    cm: [28, 28],
    stout: 40,
    pull: 0.1,
    pace: 'slow',
    often: 3,
    junk: true,
    pays: 3,
    says: 'Left foot, size 43.',
  },
  box: {
    name: 'Soggy cardboard box',
    german: 'Karton',
    cm: [40, 40],
    stout: 12,
    pull: 0.2,
    pace: 'slow',
    often: 2,
    junk: true,
    pays: 1,
    says: 'Once it is dry, somebody will love it more than any fish.',
  },
  duck: {
    name: 'Rubber duck',
    german: 'Quietscheente',
    cm: [9, 9],
    stout: 60,
    pull: 0,
    often: 1.5,
    junk: true,
    pays: 4,
    says: 'It escaped from a bathtub. Not from yours, it says.',
  },
  gnome: {
    name: 'Garden gnome',
    german: 'Gartenzwerg',
    cm: [34, 34],
    stout: 60,
    pull: 0.15,
    pace: 'slow',
    often: 1,
    junk: true,
    pays: 12,
    says: 'He is still smiling.',
  },
  can: {
    name: 'Tin can',
    german: 'Konservendose',
    cm: [11, 11],
    stout: 80,
    pull: 0,
    often: 4,
    junk: true,
    pays: 1,
    says: 'Ravioli, best before 1994.',
  },
  bottle: {
    name: 'Deposit bottle',
    german: 'Pfandflasche',
    cm: [27, 27],
    stout: 3,
    pull: 0,
    often: 4,
    junk: true,
    pays: 2,
    says: 'Somebody threw money away.',
  },
  tyre: {
    name: 'Car tyre',
    german: 'Autoreifen',
    cm: [60, 60],
    stout: 40,
    pull: 0.45,
    pace: 'slow',
    often: 2.5,
    junk: true,
    pays: 6,
    says: 'You were so sure that this was a catfish.',
  },
  phone: {
    name: 'Old phone',
    german: 'Altes Handy',
    cm: [12, 12],
    stout: 70,
    pull: 0,
    often: 1,
    junk: true,
    pays: 8,
    says: 'Still has two bars of battery, and 38 missed calls from Mum.',
  },
  chest: {
    name: 'Treasure chest',
    german: 'Schatzkiste',
    cm: [32, 32],
    stout: 150,
    pull: 0.6,
    pace: 'slow',
    often: 0.3,
    junk: true,
    pays: 50,
    says: 'Real coins. Nobody in Soltau asks any questions.',
  },
} as const satisfies Record<string, Kind>
export type CatchId = keyof typeof CATCHES
export const CATCH_IDS = Object.keys(CATCHES) as Array<CatchId>
export const isCatch = (id: string): id is CatchId => Object.hasOwn(CATCHES, id)
export const kindOf = (id: CatchId): Kind => CATCHES[id]
export const FISH_IDS = CATCH_IDS.filter((id) => !kindOf(id).junk)
export const JUNK_IDS = CATCH_IDS.filter((id) => kindOf(id).junk)

/** What makes you better at it. Once bought, it is there for both of you. */
export const TACKLE = {
  worms: {
    name: 'Worm farm',
    german: 'Wurmfarm',
    price: 30,
    says: 'Lives on the balcony. Something bites in half the time.',
  },
  rod: {
    name: 'Carbon rod',
    german: 'Carbonrute',
    price: 45,
    says: 'Bends further, so the line lasts a good deal longer.',
  },
  reel: {
    name: 'Fast reel',
    german: 'Schnelle Rolle',
    price: 60,
    says: 'Reels in half as fast again.',
  },
  fly: {
    name: 'Salmon fly',
    german: 'Lachsfliege',
    price: 80,
    says: 'Feathers that only salmon and trout believe in.',
  },
} as const
export type TackleId = keyof typeof TACKLE
export const TACKLE_IDS = Object.keys(TACKLE) as Array<TackleId>
export const tackleIdValidator = v.union(
  ...TACKLE_IDS.map((id) => v.literal(id)),
)

/** A number from 0 to 1 that is always the same for the same text. */
export function luck(text: string): number {
  let hash = 0x811c9dc5
  for (let index = 0; index < text.length; index++)
    hash = Math.imul(hash ^ text.charCodeAt(index), 0x01000193)
  // Texts that only differ at the end would be too much alike.
  hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b)
  hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b)
  return ((hash ^ (hash >>> 16)) >>> 0) / 2 ** 32
}

export const isDark = (at: number) => {
  const hour = hourAt(at)
  return hour >= 20 || hour < 6
}

/** How much more a fish bites at home, and one of the depths far out. */
const AT_HOME = 3
const ELSEWHERE = 0.35
/** Fish that wait for the night still make a mistake now and then. */
const BY_DAY = 0.04

/** How much more salmon and trout bite with a fly on the line. */
const FOR_A_FLY = 2.5

const chanceOf = (
  { often, night, deep, home, noble, salmon }: Kind,
  { water, power, at, fly, clean = 0 }: Omit<Cast, 'by'>,
) =>
  often *
  (noble && fly ? FOR_A_FLY : 1) *
  (salmon ? 1 + 0.6 * clean : 1) *
  (night && !isDark(at) ? BY_DAY : 1) *
  (deep ? 0.2 + 1.6 * power : 1.2 - 0.4 * power) *
  (home ? (home === water ? AT_HOME : ELSEWHERE) : 1)

export type Cast = {
  /** Who threw it. */
  by: string
  water: WaterId
  /** From 0 for right in front of you to 1 for as far as it goes. */
  power: number
  /** When it landed, by the server's clock. */
  at: number
  /** Whether there was a salmon fly on it, and how clean the river was. */
  fly?: boolean
  clean?: number
}
export type Catch = { kind: CatchId; cm: number }

/**
 * What bites. It follows from the cast alone, so the browser knows at once and
 * the server comes to the same answer later. One call for a fish is enough.
 */
export function biting(cast: Cast): Catch {
  const seed = `${cast.by} ${cast.water} ${cast.at}`
  const chances = CATCH_IDS.map((id) => chanceOf(kindOf(id), cast))
  let left = luck(`${seed} kind`) * chances.reduce((sum, one) => sum + one, 0)
  const index = chances.findIndex((one) => (left -= one) < 0)
  const kind = CATCH_IDS[Math.max(0, index)]
  const { cm } = CATCHES[kind]
  // Small ones are common, and nobody meets the largest every day.
  const share = luck(`${seed} size`) ** 2.2
  return { kind, cm: Math.round(cm[0] + (cm[1] - cm[0]) * share) }
}

export const gramsOf = ({ kind, cm }: Catch) =>
  Math.max(1, Math.round((CATCHES[kind].stout * cm ** 3) / 1_000))

/** What the kitchen makes of one: whether it is salmon, and how many fillets. */
export function filletsOf(fish: Catch) {
  const grams = gramsOf(fish)
  return {
    food: kindOf(fish.kind).salmon ? 'salmon' : 'fish',
    count: grams < 60 ? 0 : grams < 500 ? 1 : grams < 2_000 ? 2 : 3,
  } as const
}

/** What the pet did with one that was served to it. */
export const verdictValidator = v.union(
  v.literal('loved'),
  v.literal('ate'),
  v.literal('refused'),
)
export type Verdict = Infer<typeof verdictValidator>

const pageValidator = v.object({
  /** How many of them came out of the water. */
  count: v.number(),
  /** The longest one, and who caught it. */
  cm: v.number(),
  by: v.id('users'),
  /** Missing until the pet has tried one. */
  pet: v.optional(verdictValidator),
})
export type Page = Infer<typeof pageValidator>

const caughtValidator = v.object({ kind: v.string(), cm: v.number() })
/** What a flat stores for fishing. Every field must be optional. */
export const home = v.object({
  /** By the name of the fish. */
  book: v.optional(v.record(v.string(), pageValidator)),
  /** What you brought home for the pet. */
  bucket: v.optional(v.array(caughtValidator)),
  /** What you two have bought for it. */
  tackle: v.optional(v.array(tackleIdValidator)),
  /** Who has passed the test, and who was told that there is one. */
  licences: v.optional(v.array(v.id('users'))),
  warned: v.optional(v.array(v.id('users'))),
  /** The cast that each player's last catch came from. */
  last: v.optional(v.record(v.id('users'), v.number())),
})
export type Fishing = Infer<typeof home>

/** What a player takes along to their next flat: it is good for life. */
export const keeps = v.object({ licence: v.optional(v.boolean()) })

export const LICENCE_FEE = 15
/** The test. Everybody can take it as often as they like. */
export const EXAM = [
  {
    asks: 'The float goes under. What do you do?',
    options: ['Strike', 'Applaud', 'Wait for the ambulance'],
    right: 0,
  },
  {
    asks: 'The fish is smaller than your thumb. What do you do?',
    options: ['Feed it up', 'Let it go', 'Hold it closer to the camera'],
    right: 1,
  },
  {
    asks: 'You pull out a boot. What do you do?',
    options: ['Throw it back', 'Fish for the other one', 'Take it along'],
    right: 2,
  },
] as const
/** The first answer that is wrong, or null for whoever has passed. */
export function wrongAnswer(answers: ReadonlyArray<number>): number | null {
  const at = EXAM.findIndex(({ right }, index) => answers[index] !== right)
  return at < 0 ? null : at
}

/** How often somebody on the bank minds a fish that was caught without one. */
export const REPORTED = 0.25
/**
 * What happens to whoever lands something. Nobody minds trash, and the first
 * time they only ask. Without police in the game yet, it stays at that.
 */
export function minded(
  { licences = [], warned = [] }: Pick<Fishing, 'licences' | 'warned'>,
  {
    userId,
    junk = false,
    hasPolice,
    luck: chance,
  }: { userId: string; junk?: boolean; hasPolice: boolean; luck: number },
): 'asked' | 'reported' | null {
  const has = (list: ReadonlyArray<string>) => list.includes(userId)
  if (junk || has(licences) || chance >= REPORTED) return null
  if (!has(warned)) return 'asked'
  return hasPolice ? 'reported' : null
}

/** More do not fit in. */
export const BUCKET = 5

/** So much trash makes the river cleaner, and what the town pays for it. */
export const CLEANER = [
  { at: 10, pays: 25 },
  { at: 25, pays: 50 },
  { at: 50, pays: 100 },
] as const
export const trashIn = (book: Fishing['book']) =>
  JUNK_IDS.reduce((sum, id) => sum + (book?.[id]?.count ?? 0), 0)
/** From 0 for the river as you found it to 3. */
export const cleanOf = (book: Fishing['book']) =>
  CLEANER.filter(({ at }) => trashIn(book) >= at).length

/** Nobody can fish with something they do not have. */
export const isEquipped = (
  { fly = false, clean = 0 }: Pick<Cast, 'fly' | 'clean'>,
  { tackle = [], book }: Fishing,
) =>
  (!fly || tackle.includes('fly')) &&
  Number.isInteger(clean) &&
  clean >= 0 &&
  clean <= cleanOf(book)

/** Browsers are a little ahead, and a big one can take a while. */
const EARLY_MS = 5_000
const LONGEST_MS = 10 * 60_000
/** Nobody casts and lands one faster than this. */
export const SOONEST_MS = 3_000

/** Whether a catch from this cast can be true. */
export const isBelievable = (
  { power, at }: Pick<Cast, 'power' | 'at'>,
  last: number | undefined,
  now: number,
) =>
  Number.isInteger(at) &&
  power >= 0 &&
  power <= 1 &&
  at <= now + EARLY_MS &&
  at > now - LONGEST_MS &&
  (last === undefined || at >= last + SOONEST_MS)

/** What is special about a catch, before it is written down. */
export function newsOf(
  book: Fishing['book'],
  { kind, cm }: Catch,
): 'first' | 'record' | null {
  const page = book?.[kind]
  if (!page) return 'first'
  return !kindOf(kind).junk && cm > page.cm ? 'record' : null
}

/** Writes a catch down. */
export function writtenDown(
  book: Fishing['book'],
  { kind, cm }: Catch,
  by: Page['by'],
): NonNullable<Fishing['book']> {
  const page = book?.[kind]
  const isBest = newsOf(book, { kind, cm }) !== null
  return {
    ...book,
    [kind]: {
      ...page,
      count: (page?.count ?? 0) + 1,
      cm: isBest ? cm : page!.cm,
      by: isBest ? by : page!.by,
    },
  }
}

/**
 * What this pet thinks of a fish. It never changes, and nobody knows before
 * they have served one.
 */
export function verdictOf(flat: string, kind: CatchId): Verdict {
  const taste = luck(`${flat} likes ${kind}`)
  return taste < 0.25 ? 'refused' : taste > 0.78 ? 'loved' : 'ate'
}

/** Two bites are not a meal. In hundredths of a full pet. */
export function mealOf({ kind, cm }: Catch, verdict: Verdict): number {
  const size = Math.min(1, gramsOf({ kind, cm }) / 400)
  return Math.round((verdict === 'loved' ? 25 : 12) + 22 * size)
}
