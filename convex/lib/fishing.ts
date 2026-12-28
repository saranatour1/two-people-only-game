import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import { hourAt } from './clock.ts'
import { seasonAt, skyAt } from './weather.ts'
import type { Season, Sky } from './weather.ts'

export type Water = {
  id: string
  name: string
  turn: number
  stands: readonly [
    { readonly x: number; readonly z: number },
    { readonly x: number; readonly z: number },
  ]
  far: number
  closed?: true
  lake?: string
  like?: string
  signAt?: number
  beat: {
    readonly comes: ReadonlyArray<readonly [x: number, z: number]>
    readonly goes: ReadonlyArray<readonly [x: number, z: number]>
  }
}

const PARK_LAKE = 'a lake in the Heide Park'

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
    beat: {
      comes: [
        [103.6, -2.8],
        [77.6, -4.8],
        [72.6, -10.8],
        [72.6, -15.8],
      ],
      goes: [
        [72.6, -15.8],
        [38.6, -15.8],
      ],
    },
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
    beat: {
      comes: [
        [89, 237.4],
        [81, 214.4],
        [79, 211.4],
        [76, 208.4],
        [75, 208.4],
      ],
      goes: [
        [75, 208.4],
        [81, 208.4],
        [103, 192.4],
      ],
    },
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
    beat: {
      comes: [
        [-105, 132.5],
        [-105, 98.5],
      ],
      goes: [
        [-105, 98.5],
        [-105, 64.5],
      ],
    },
  },
  {
    id: 'bend',
    name: 'Böhme, at the bend',
    turn: 0.53,
    stands: [
      { x: -41.9, z: 157 },
      { x: -43.9, z: 158.2 },
    ],
    far: 15,
    beat: {
      comes: [
        [-74, 171.7],
        [-44, 155.7],
      ],
      goes: [
        [-44, 155.7],
        [-14, 139.7],
      ],
    },
  },
  {
    id: 'pond',
    name: 'Tiergarten pond',
    turn: -0.79,
    stands: [
      { x: -154.2, z: -76.78 },
      { x: -155.46, z: -78.06 },
    ],
    far: 10,
    closed: true,
    signAt: -2.6,
    beat: {
      comes: [
        [-116, -75],
        [-137.6, -75],
        [-151, -77.8],
        [-153.2, -79.05],
      ],
      goes: [
        [-153.2, -79.05],
        [-151, -77.8],
        [-137.6, -75],
        [-116, -75],
      ],
    },
  },
  {
    id: 'heide-squid',
    name: 'Heide Park, by the squid',
    lake: PARK_LAKE,
    like: 'meadow',
    turn: 1.36,
    stands: [
      { x: 2323.2, z: -4479.4 },
      { x: 2323.8, z: -4481.8 },
    ],
    far: 14,
    beat: {
      comes: [
        [2322, -4506.7],
        [2319.2, -4498],
        [2315.6, -4484.4],
        [2321.4, -4481],
      ],
      goes: [
        [2321.4, -4481],
        [2315.6, -4484.4],
        [2312.9, -4472.3],
        [2310.4, -4460.4],
      ],
    },
  },
  {
    id: 'heide-castle',
    name: 'Heide Park, between the lakes',
    lake: PARK_LAKE,
    like: 'meadow',
    turn: 0.77,
    stands: [
      { x: 2401.9, z: -4504.7 },
      { x: 2403.7, z: -4506.3 },
    ],
    far: 15,
    beat: {
      comes: [
        [2435.1, -4519.9],
        [2430.3, -4520.2],
        [2417.2, -4519.6],
        [2410.6, -4516.1],
        [2401.3, -4507],
      ],
      goes: [
        [2401.3, -4507],
        [2410.6, -4516.1],
        [2406, -4511.6],
        [2401.4, -4508.2],
        [2397.2, -4505.2],
        [2392.3, -4502.4],
      ],
    },
  },
  {
    id: 'heide-koloss',
    name: 'Heide Park, below the Koloss',
    lake: PARK_LAKE,
    like: 'meadow',
    turn: -0.54,
    stands: [
      { x: 2464.3, z: -4490.8 },
      { x: 2466.3, z: -4489.6 },
    ],
    far: 15,
    beat: {
      comes: [
        [2484.8, -4486.4],
        [2483.3, -4488.5],
        [2478.1, -4493.2],
        [2473.4, -4495.8],
        [2469.6, -4495.8],
        [2465.2, -4496.4],
        [2466.4, -4492],
      ],
      goes: [
        [2466.4, -4492],
        [2465.2, -4496.4],
        [2459.7, -4498],
        [2455.1, -4501.4],
        [2452, -4507.2],
        [2450, -4510.8],
      ],
    },
  },
  {
    id: 'heide-island',
    name: 'Heide Park, by the island',
    lake: PARK_LAKE,
    like: 'mill',
    turn: 0.46,
    stands: [
      { x: 2206.1, z: -4440.7 },
      { x: 2208.3, z: -4441.7 },
    ],
    far: 14,
    beat: {
      comes: [
        [2219.5, -4464.9],
        [2213.6, -4455.6],
        [2203.5, -4447.1],
        [2206.3, -4443.1],
      ],
      goes: [
        [2206.3, -4443.1],
        [2203.5, -4447.1],
        [2191.6, -4441.2],
        [2179.3, -4440.8],
      ],
    },
  },
  {
    id: 'heide-ship',
    name: 'Heide Park, behind the ship',
    lake: PARK_LAKE,
    like: 'mill',
    turn: 2.75,
    stands: [
      { x: 2173.2, z: -4393.9 },
      { x: 2171, z: -4394.9 },
    ],
    far: 14,
    beat: {
      comes: [
        [2154, -4372.9],
        [2158, -4375.6],
        [2161.2, -4380.4],
        [2164.4, -4384.4],
        [2171, -4385.1],
        [2171.3, -4392.5],
      ],
      goes: [
        [2171.3, -4392.5],
        [2171, -4385.1],
        [2179.6, -4384.4],
        [2190.5, -4382.3],
        [2194.4, -4381.6],
      ],
    },
  },
  {
    id: 'heide-quiet',
    name: 'Heide Park, at the quiet pond',
    lake: PARK_LAKE,
    like: 'mill',
    turn: 1.22,
    stands: [
      { x: 2225.6, z: -4381.6 },
      { x: 2226.4, z: -4383.8 },
    ],
    far: 10,
    beat: {
      comes: [
        [2198.2, -4381.4],
        [2207.7, -4385.7],
        [2215.7, -4394.4],
        [2224, -4383.4],
      ],
      goes: [
        [2224, -4383.4],
        [2215.7, -4394.4],
        [2221.3, -4402.7],
        [2225.5, -4411.2],
        [2227.6, -4414],
      ],
    },
  },
] as const satisfies ReadonlyArray<Water>
export type WaterId = (typeof WATERS)[number]['id']
export const waterIdValidator = v.union(
  ...WATERS.map(({ id }) => v.literal(id)),
)
export const findWater = (id: WaterId): Water =>
  WATERS.find((water) => water.id === id)!

const LIKE = new Map(WATERS.map(({ id, like }: Water) => [id, like]))

export const SHORTEST_CAST_M = 4
export const castTo = ({ far }: Water, power: number) =>
  SHORTEST_CAST_M + (far - SHORTEST_CAST_M) * power

export type Pace = 'slow' | 'steady' | 'quick'

type Kind = {
  name: string
  german: string
  cm: readonly [number, number]
  stout: number
  pull: number
  pace?: Pace
  often: number
  night?: true
  deep?: true
  home?: WaterId
  season?: Season
  sky?: Sky
  noble?: true
  salmon?: true
  old?: true
  stray?: true
  junk?: true
  pays?: number
  says: string
}

export const CATCHES = {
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
    season: 'autumn',
    sky: 'clouds',
    says: 'Striped like pyjamas, and just as spiky.',
  },
  rudd: {
    name: 'Rudd',
    german: 'Rotfeder',
    cm: [12, 36],
    stout: 12,
    pull: 0.18,
    often: 8,
    season: 'summer',
    sky: 'clear',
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
    sky: 'clear',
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
    season: 'spring',
    says: 'German for hazel. Nobody knows why.',
  },
  gudgeon: {
    name: 'Gudgeon',
    german: 'Gründling',
    cm: [8, 17],
    stout: 9,
    pull: 0.03,
    often: 7,
    sky: 'rain',
    says: 'Small, and very sure of itself.',
  },
  chub: {
    name: 'Chub',
    german: 'Döbel',
    cm: [20, 62],
    stout: 12,
    pull: 0.45,
    often: 7,
    sky: 'clear',
    says: 'Eats everything. Even cherries.',
  },
  ruffe: {
    name: 'Ruffe',
    german: 'Kaulbarsch',
    cm: [8, 20],
    stout: 12,
    pull: 0.05,
    often: 5,
    season: 'spring',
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
    sky: 'clouds',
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
  minnow: {
    name: 'Minnow',
    german: 'Elritze',
    cm: [5, 11],
    stout: 9,
    pull: 0.01,
    pace: 'quick',
    often: 4,
    home: 'town',
    sky: 'clear',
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
    season: 'spring',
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
    season: 'winter',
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
    sky: 'rain',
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
    season: 'spring',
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
    season: 'summer',
    sky: 'rain',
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
    season: 'spring',
    says: 'Smells of cucumber. Really.',
  },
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
    season: 'autumn',
    sky: 'clouds',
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
    season: 'autumn',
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
    season: 'winter',
    sky: 'snow',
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
    season: 'summer',
    sky: 'rain',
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
    season: 'spring',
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
    season: 'autumn',
    sky: 'clouds',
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
    season: 'autumn',
    sky: 'rain',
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
    season: 'autumn',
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
    season: 'winter',
    sky: 'snow',
    says: 'The Danube is 600 kilometres away. It does not want to talk about it.',
  },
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
    season: 'summer',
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
    season: 'summer',
    sky: 'clear',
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
    season: 'summer',
    sky: 'rain',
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
    season: 'summer',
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
    season: 'summer',
    sky: 'clear',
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
    season: 'summer',
    sky: 'clear',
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
    season: 'summer',
    sky: 'clear',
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
    season: 'summer',
    sky: 'clear',
    says: 'Named after a snack, dressed for a party.',
  },
  pike: {
    name: 'Pike',
    german: 'Hecht',
    cm: [40, 128],
    stout: 7,
    pull: 0.9,
    pace: 'quick',
    often: 3.5,
    home: 'meadow',
    season: 'autumn',
    sky: 'clouds',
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
    season: 'autumn',
    sky: 'clouds',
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
    season: 'spring',
    sky: 'clouds',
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
    season: 'spring',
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
    season: 'summer',
    says: 'Its family is older than the dinosaurs.',
  },
  vimba: {
    name: 'Vimba',
    german: 'Zährte',
    cm: [18, 48],
    stout: 11,
    pull: 0.3,
    often: 3.5,
    home: 'bend',
    season: 'spring',
    says: 'A nase that decided against the nose.',
  },
  schneider: {
    name: 'Schneider',
    german: 'Schneider',
    cm: [7, 15],
    stout: 9,
    pull: 0.02,
    pace: 'quick',
    often: 3.5,
    home: 'bend',
    sky: 'clear',
    says: 'German for tailor. It even has a seam down its side.',
  },
  houting: {
    name: 'Houting',
    german: 'Nordseeschnäpel',
    cm: [25, 56],
    stout: 9,
    pull: 0.4,
    pace: 'quick',
    often: 2,
    deep: true,
    home: 'bend',
    season: 'winter',
    sky: 'snow',
    says: 'Was gone for eighty years. It does not say where.',
  },
  flounder: {
    name: 'Flounder',
    german: 'Flunder',
    cm: [15, 48],
    stout: 13,
    pull: 0.35,
    pace: 'slow',
    often: 2,
    home: 'bend',
    season: 'summer',
    says: 'Lay on its side once, and stayed like that.',
  },
  goby: {
    name: 'Round goby',
    german: 'Schwarzmundgrundel',
    cm: [8, 24],
    stout: 13,
    pull: 0.06,
    often: 4,
    season: 'autumn',
    says: 'Came by ship, invited nobody, and is now everywhere.',
  },
  sunbleak: {
    name: 'Sunbleak',
    german: 'Moderlieschen',
    cm: [4, 11],
    stout: 7,
    pull: 0.01,
    pace: 'quick',
    often: 3,
    home: 'mill',
    season: 'summer',
    sky: 'clear',
    says: 'Its German name sounds like a very old aunt.',
  },
  'golden-orfe': {
    name: 'Golden orfe',
    german: 'Goldorfe',
    cm: [20, 56],
    stout: 13,
    pull: 0.35,
    often: 5,
    home: 'pond',
    season: 'summer',
    sky: 'clear',
    says: 'It has a name. It is not going to tell you.',
  },
  sterlet: {
    name: 'Sterlet',
    german: 'Sterlet',
    cm: [35, 96],
    stout: 5,
    pull: 0.65,
    pace: 'slow',
    often: 3,
    deep: true,
    home: 'pond',
    season: 'spring',
    sky: 'rain',
    says: 'A sturgeon for people with less room.',
  },
  'tiger-trout': {
    name: 'Tiger trout',
    german: 'Tigerforelle',
    cm: [22, 56],
    stout: 12,
    pull: 0.6,
    pace: 'quick',
    often: 3,
    noble: true,
    home: 'pond',
    season: 'winter',
    sky: 'clouds',
    says: 'Its parents were two kinds of trout. Nobody talks about it.',
  },
  char: {
    name: 'Arctic char',
    german: 'Seesaibling',
    cm: [20, 62],
    stout: 10,
    pull: 0.5,
    pace: 'quick',
    often: 3,
    noble: true,
    home: 'pond',
    season: 'winter',
    sky: 'snow',
    says: 'Finds Soltau in winter rather mild.',
  },
  piranha: {
    name: 'Piranha',
    german: 'Piranha',
    cm: [14, 34],
    stout: 20,
    pull: 0.55,
    pace: 'quick',
    often: 1.5,
    home: 'pond',
    season: 'summer',
    says: 'Somebody’s pet, until the aquarium was too small. Or the hamster was gone.',
  },
  eel: {
    name: 'Eel',
    german: 'Aal',
    cm: [35, 98],
    stout: 1.8,
    pull: 0.6,
    often: 7,
    night: true,
    season: 'summer',
    sky: 'rain',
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
    season: 'summer',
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
    season: 'winter',
    sky: 'snow',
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
    season: 'summer',
    sky: 'rain',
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
    season: 'spring',
    says: 'Nine eyes, says the name. It has two.',
  },
  lobster: {
    name: 'Lobster',
    german: 'Hummer',
    cm: [22, 52],
    stout: 30,
    pull: 0.35,
    pace: 'slow',
    often: 0.5,
    home: 'mill',
    stray: true,
    says: 'Fell off a lorry on its way to a restaurant in Hamburg. Still blue, and would like to stay that way.',
  },
  shrimp: {
    name: 'Brown shrimp',
    german: 'Nordseegarnele',
    cm: [4, 9],
    stout: 7,
    pull: 0.01,
    pace: 'quick',
    often: 0.5,
    home: 'bend',
    stray: true,
    says: 'Was on its way to Morocco to be peeled. It got off early.',
  },
  octopus: {
    name: 'Octopus',
    german: 'Krake',
    cm: [30, 92],
    stout: 9,
    pull: 0.6,
    often: 0.4,
    deep: true,
    home: 'town',
    stray: true,
    says: 'Opened its tank in Hamburg, read the timetable and changed trains in Soltau.',
  },
  heinz: {
    name: 'Old Heinz',
    german: 'Der alte Heinz',
    cm: [231, 231],
    stout: 7,
    pull: 1,
    pace: 'slow',
    often: 45,
    old: true,
    home: 'meadow',
    says: 'He knows every hook in this river. He let you win.',
  },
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
  trolley: {
    name: 'Shopping trolley',
    german: 'Einkaufswagen',
    cm: [90, 90],
    stout: 25,
    pull: 0.55,
    pace: 'slow',
    often: 1.5,
    junk: true,
    pays: 7,
    says: 'The one euro is still in it.',
  },
  umbrella: {
    name: 'Umbrella',
    german: 'Regenschirm',
    cm: [80, 80],
    stout: 1,
    pull: 0.3,
    pace: 'quick',
    often: 1.8,
    junk: true,
    pays: 3,
    sky: 'rain',
    says: 'Wetter than it was ever meant to be.',
  },
  teeth: {
    name: 'False teeth',
    german: 'Gebiss',
    cm: [6, 6],
    stout: 250,
    pull: 0,
    often: 1,
    junk: true,
    pays: 9,
    says: 'Technically, they bit.',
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
export const STRAY_IDS = CATCH_IDS.filter((id) => kindOf(id).stray)
export const JUNK_IDS = CATCH_IDS.filter((id) => kindOf(id).junk)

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
  glow: {
    name: 'Glow stick',
    german: 'Knicklicht',
    price: 25,
    says: 'On the float at night. Twice as many night fish come to look.',
  },
  net: {
    name: 'Landing net',
    german: 'Kescher',
    price: 35,
    says: 'Helps over the last metres, where most lines snap.',
  },
  bell: {
    name: 'Bite bell',
    german: 'Aalglocke',
    price: 40,
    says: 'Rings when something bites, and you have longer to strike.',
  },
  duck: {
    name: 'Duck float',
    german: 'Entenpose',
    price: null,
    says: 'A rubber duck instead of a float. It has always wanted this job.',
  },
  bucket: {
    name: 'Bigger bucket',
    german: 'Größerer Eimer',
    price: null,
    says: 'Holds eight fish for your pet.',
  },
  magnet: {
    name: 'Magnet',
    german: 'Magnet',
    price: null,
    says: 'Pulls coins out along with the trash. Every piece pays €2 more.',
  },
  map: {
    name: 'Old river map',
    german: 'Alte Flusskarte',
    price: null,
    says: 'Fish that live where you stand bite twice as often.',
  },
  cheese: {
    name: 'Smelly cheese',
    german: 'Stinkekäse',
    price: null,
    says: 'Wakes up the night fish, so they bite by day too.',
  },
  flask: {
    name: 'Thermos flask',
    german: 'Thermoskanne',
    price: null,
    says: 'Warm hands. You have longer for a perfect strike.',
  },
  boilies: {
    name: 'Boilies',
    german: 'Boilies',
    price: null,
    says: 'Little balls of bait. The fish that bite are bigger.',
  },
  hook: {
    name: 'Circle hook',
    german: 'Kreishaken',
    price: null,
    says: 'Fish stay on much longer when the line hangs loose.',
  },
  gold: {
    name: 'Golden rod',
    german: 'Goldene Angel',
    price: null,
    says: 'From Old Heinz. The line hardly ever snaps.',
  },
} as const satisfies Record<
  string,
  { name: string; german: string; price: number | null; says: string }
>
export type TackleId = keyof typeof TACKLE
export const TACKLE_IDS = Object.keys(TACKLE) as Array<TackleId>
export const tackleIdValidator = v.union(
  ...TACKLE_IDS.map((id) => v.literal(id)),
)

export function steadyRandom(text: string): number {
  let hash = 0x811c9dc5
  for (let index = 0; index < text.length; index++)
    hash = Math.imul(hash ^ text.charCodeAt(index), 0x01000193)
  hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b)
  hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b)
  return ((hash ^ (hash >>> 16)) >>> 0) / 2 ** 32
}

export const isDark = (at: number) => {
  const hour = hourAt(at)
  return hour >= 20 || hour < 6
}

type Outside = { name: string; says: string; waits?: number }
export const SEASONS: Record<
  Season,
  Outside & { pull?: number; small?: number }
> = {
  spring: {
    name: 'Spring',
    says: 'The fish are hungry after the winter, so they bite sooner.',
    waits: 0.7,
  },
  summer: {
    name: 'Summer',
    says: 'The water is warm, and the fish pull harder.',
    pull: 1.1,
  },
  autumn: {
    name: 'Autumn',
    says: 'The fish are eating for the winter, so bigger ones bite.',
    small: 0.75,
  },
  winter: {
    name: 'Winter',
    says: 'The water is cold. The fish take their time and pull less.',
    waits: 1.2,
    pull: 0.8,
  },
}
export const SKIES: Record<Sky, Outside> = {
  clear: {
    name: 'Clear sky',
    says: 'The fish that like it up there come to the top.',
  },
  clouds: {
    name: 'Clouds',
    says: 'The hunters come out, because nobody sees them.',
  },
  rain: {
    name: 'Rain',
    says: 'The river is full of worms. Something bites sooner, and night fish come out by day.',
    waits: 0.6,
  },
  snow: {
    name: 'Snow',
    says: 'The fish that like it cold are in a good mood.',
  },
}
export const outsideAt = (at: number) => ({
  season: SEASONS[seasonAt(at)],
  sky: SKIES[skyAt(at)],
})
export const bitesWellAt = (id: CatchId, at: number) => {
  const { season, sky } = kindOf(id)
  return season === seasonAt(at) || sky === skyAt(at)
}

const BITES_MORE_IN_SEASON = 1.6
const OUT_OF_SEASON = 0.7
const BITES_MORE_UNDER_ITS_SKY = 2
const BITES_MORE_AT_HOME = 3
const ELSEWHERE = 0.35
const NIGHT_FISH_BITE_BY_DAY = 0.04
const NIGHT_FISH_BITE_IN_RAIN_BY_DAY = 0.25
const NIGHT_FISH_BITE_ON_CHEESE_BY_DAY = 0.6
const BITES_MORE_WITH_A_MAP = 2
const HEINZ_BITES_MORE_WITH_A_MAP = 1.5

const BITES_MORE_ON_A_FLY = 2.5
const BITES_MORE_ON_A_LIGHT = 2

const chanceOf = (
  { often, night, deep, home, season, sky, noble, salmon, old }: Kind,
  {
    water,
    power,
    at,
    fly,
    glow,
    cheese,
    map,
    ready,
    clean = 0,
  }: Omit<Cast, 'by'>,
  now: { season: Season; sky: Sky },
) => {
  const livesHere = home === water || home === LIKE.get(water)
  if (old)
    return ready && home === water
      ? often * (map ? HEINZ_BITES_MORE_WITH_A_MAP : 1)
      : 0
  return (
    often *
    (night && glow && isDark(at) ? BITES_MORE_ON_A_LIGHT : 1) *
    (noble && fly ? BITES_MORE_ON_A_FLY : 1) *
    (salmon ? 1 + 0.6 * clean : 1) *
    (night && !isDark(at)
      ? cheese
        ? NIGHT_FISH_BITE_ON_CHEESE_BY_DAY
        : now.sky === 'rain'
          ? NIGHT_FISH_BITE_IN_RAIN_BY_DAY
          : NIGHT_FISH_BITE_BY_DAY
      : 1) *
    (season
      ? season === now.season
        ? BITES_MORE_IN_SEASON
        : OUT_OF_SEASON
      : 1) *
    (sky === now.sky ? BITES_MORE_UNDER_ITS_SKY : 1) *
    (deep ? 0.2 + 1.6 * power : 1.2 - 0.4 * power) *
    (home
      ? livesHere
        ? BITES_MORE_AT_HOME * (map ? BITES_MORE_WITH_A_MAP : 1)
        : ELSEWHERE
      : 1)
  )
}

export type Cast = {
  by: string
  water: WaterId
  power: number
  at: number
  fly?: boolean
  clean?: number
  glow?: boolean
  cheese?: boolean
  map?: boolean
  boilies?: boolean
  ready?: boolean
}
export type Catch = { kind: CatchId; cm: number }

const MOSTLY_SMALL = { usual: 2.2, boilies: 1.3 }

export function catchOf(cast: Cast): Catch {
  const seed = `${cast.by} ${cast.water} ${cast.at}`
  const now = { season: seasonAt(cast.at), sky: skyAt(cast.at) }
  const chances = CATCH_IDS.map((id) => chanceOf(kindOf(id), cast, now))
  let left =
    steadyRandom(`${seed} kind`) * chances.reduce((sum, one) => sum + one, 0)
  const index = chances.findIndex((one) => (left -= one) < 0)
  const kind = CATCH_IDS[Math.max(0, index)]
  const { cm } = CATCHES[kind]
  const share =
    steadyRandom(`${seed} size`) **
    ((cast.boilies ? MOSTLY_SMALL.boilies : MOSTLY_SMALL.usual) *
      (SEASONS[now.season].small ?? 1))
  return { kind, cm: Math.round(cm[0] + (cm[1] - cm[0]) * share) }
}

export const gramsOf = ({ kind, cm }: Catch) =>
  Math.max(1, Math.round((CATCHES[kind].stout * cm ** 3) / 1_000))

export function filletsOf(fish: Catch) {
  const grams = gramsOf(fish)
  return {
    food: kindOf(fish.kind).salmon ? 'salmon' : 'fish',
    count: grams < 60 ? 0 : grams < 500 ? 1 : grams < 2_000 ? 2 : 3,
  } as const
}

const PRICE = { least: 2, perRootOfKilo: 2 }
const RARITY = { usual: 4, least: 0.6, most: 2.5 }
export function priceOf(fish: Catch) {
  const { often } = kindOf(fish.kind)
  const rare = Math.min(
    RARITY.most,
    Math.max(RARITY.least, Math.sqrt(RARITY.usual / often)),
  )
  const kilos = gramsOf(fish) / 1_000
  return Math.round(
    (PRICE.least + PRICE.perRootOfKilo * Math.sqrt(kilos)) * rare,
  )
}

export const HOST_SAYS = [
  'Fish of the day. Yesterday it was sausage.',
  'It still looks at me. That means it is fresh.',
  'I will write “regional” on the board and take four euros more.',
]

export const verdictValidator = v.union(
  v.literal('loved'),
  v.literal('ate'),
  v.literal('refused'),
)
export type Verdict = Infer<typeof verdictValidator>

const pageValidator = v.object({
  count: v.number(),
  cm: v.number(),
  by: v.id('users'),
  pet: v.optional(verdictValidator),
})
export type Page = Infer<typeof pageValidator>

export const caughtValidator = v.object({ kind: v.string(), cm: v.number() })
export const home = v.object({
  book: v.optional(v.record(v.string(), pageValidator)),
  bucket: v.optional(v.array(caughtValidator)),
  tackle: v.optional(v.array(tackleIdValidator)),
  licences: v.optional(v.array(v.id('users'))),
  warned: v.optional(v.array(v.id('users'))),
  met: v.optional(v.record(v.id('users'), v.number())),
  tasks: v.optional(v.array(v.string())),
  last: v.optional(v.record(v.id('users'), v.number())),
})
export type Fishing = Infer<typeof home>

export const keeps = v.object({ licence: v.optional(v.boolean()) })

export const LICENCE_FEE = 15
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
export function wrongAnswer(answers: ReadonlyArray<number>): number | null {
  const at = EXAM.findIndex(({ right }, index) => answers[index] !== right)
  return at < 0 ? null : at
}

export const isAllowed = (
  water: WaterId,
  { licences = [] }: Pick<Fishing, 'licences'>,
  userId: string,
) =>
  !findWater(water).closed &&
  (licences as ReadonlyArray<string>).includes(userId)

export const WARDEN = {
  round: 110,
  comes: 0.5,
  comesToPond: 0.8,
  pace: 1.5,
  stays: 6,
  warns: 9,
} as const

const lengthOf = (path: Water['beat']['comes']) =>
  path
    .slice(1)
    .reduce(
      (sum, [x, z], index) =>
        sum + Math.hypot(x - path[index][0], z - path[index][1]),
      0,
    )
function pointAlong(path: Water['beat']['comes'], metres: number) {
  let left = metres
  for (let index = 1; ; index++) {
    const [ax, az] = path[index - 1]
    const [bx, bz] = path[index]
    const length = Math.hypot(bx - ax, bz - az)
    if (left <= length || index === path.length - 1) {
      const share = Math.min(1, left / length)
      return {
        x: ax + (bx - ax) * share,
        z: az + (bz - az) * share,
        turn: Math.atan2(bx - ax, bz - az),
      }
    }
    left -= length
  }
}

export type Warden = {
  round: number
  x: number
  z: number
  turn: number
  speed: number
  until: number
  checks: boolean
}
export function wardenAt(
  flat: string,
  water: Water,
  now: number,
): Warden | null {
  const { round, comes, comesToPond, pace, stays } = WARDEN
  const seconds = now / 1_000
  const count = Math.floor(seconds / round)
  const seed = `${flat} ${water.id} ${count}`
  if (steadyRandom(`${seed} comes`) >= (water.closed ? comesToPond : comes))
    return null
  const { beat } = water
  const [there, on] = [lengthOf(beat.comes) / pace, lengthOf(beat.goes) / pace]
  const starts = steadyRandom(`${seed} starts`) * (round - there - stays - on)
  const time = seconds - count * round - starts
  if (time < 0 || time > there + stays + on) return null
  const until = there - time
  const checks = until <= 0 && until > -stays
  const at = checks
    ? { ...pointAlong(beat.comes, Infinity), turn: water.turn }
    : until > 0
      ? pointAlong(beat.comes, time * pace)
      : pointAlong(beat.goes, (-until - stays) * pace)
  return { ...at, round: count, speed: checks ? 0 : pace, until, checks }
}

const CLOCKS_DIFFER_S = 4
export function caughtByWarden(
  warden: Warden | null,
  { warned = [], met }: Pick<Fishing, 'warned' | 'met'>,
  userId: string,
): 'warned' | 'caught' | null {
  if (
    !warden ||
    warden.until > CLOCKS_DIFFER_S ||
    warden.until < -WARDEN.stays - CLOCKS_DIFFER_S ||
    (met as Record<string, number> | undefined)?.[userId] === warden.round
  )
    return null
  return (warned as ReadonlyArray<string>).includes(userId)
    ? 'caught'
    : 'warned'
}
export const WARDEN_FINE_WITHOUT_POLICE = 10

type Task = {
  name: string
  says: string
  pays: number
  needs: number
  has: (fishing: Fishing) => number
}
const caughtOf = (book: Fishing['book'], suits: (kind: Kind) => boolean) =>
  FISH_IDS.filter((id) => book?.[id] && suits(kindOf(id)))
const OPEN_WATERS = WATERS.filter(({ closed, lake }: Water) => !closed && !lake)

export const TASKS = {
  first: {
    name: 'The first fish',
    says: 'Catch any fish.',
    pays: 5,
    needs: 1,
    has: ({ book }) => caughtOf(book, () => true).length,
  },
  licence: {
    name: 'Papers, please',
    says: 'One of you passes the test for the licence.',
    pays: 10,
    needs: 1,
    has: ({ licences }) => licences?.length ?? 0,
  },
  trash: {
    name: 'Spring cleaning',
    says: 'Pull five pieces of trash out of the water.',
    pays: 10,
    needs: 5,
    has: ({ book }) => trashIn(book),
  },
  ten: {
    name: 'A page full',
    says: 'Catch ten kinds of fish.',
    pays: 20,
    needs: 10,
    has: ({ book }) => caughtOf(book, () => true).length,
  },
  both: {
    name: 'Two rods',
    says: 'Each of you holds a record in the fish book.',
    pays: 15,
    needs: 2,
    has: ({ book }) =>
      new Set(caughtOf(book, () => true).map((id) => book![id].by)).size,
  },
  loved: {
    name: 'Fussy eater',
    says: 'Serve your pet a fish that it loves.',
    pays: 20,
    needs: 1,
    has: ({ book }) =>
      Object.values(book ?? {}).filter(({ pet }) => pet === 'loved').length,
  },
  places: {
    name: 'All along the Böhme',
    says: 'Catch a fish that lives near home, in the meadow, by the road and at the bend.',
    pays: 30,
    needs: OPEN_WATERS.length,
    has: ({ book }) =>
      OPEN_WATERS.filter(
        ({ id }) => caughtOf(book, ({ home }) => home === id).length,
      ).length,
  },
  night: {
    name: 'Night shift',
    says: 'Catch three kinds of fish that bite at night.',
    pays: 30,
    needs: 3,
    has: ({ book }) => caughtOf(book, ({ night }) => night === true).length,
  },
  metre: {
    name: 'Longer than the pet',
    says: 'Catch a fish of one metre or more.',
    pays: 30,
    needs: 1,
    has: ({ book }) =>
      FISH_IDS.filter((id) => (book?.[id]?.cm ?? 0) >= 100).length,
  },
  salmon: {
    name: 'The king of the river',
    says: 'Catch any kind of salmon. They like a clean river.',
    pays: 30,
    needs: 1,
    has: ({ book }) => caughtOf(book, ({ salmon }) => salmon === true).length,
  },
  pond: {
    name: 'Forbidden waters',
    says: 'Catch two kinds of fish that live in the Tiergarten pond. Mind the warden.',
    pays: 40,
    needs: 2,
    has: ({ book }) => caughtOf(book, ({ home }) => home === 'pond').length,
  },
  thirty: {
    name: 'Half the river',
    says: 'Catch thirty kinds of fish.',
    pays: 60,
    needs: 30,
    has: ({ book }) => caughtOf(book, () => true).length,
  },
  heinz: {
    name: 'Old Heinz',
    says: 'He is 2.31 metres long, lives in the meadow, and now he is curious.',
    pays: 100,
    needs: 1,
    has: ({ book }) => (book?.heinz ? 1 : 0),
  },
} as const satisfies Record<string, Task>
export type TaskId = keyof typeof TASKS
export const TASK_IDS = Object.keys(TASKS) as Array<TaskId>

export const onlyLastTaskLeft = ({ tasks = [], book }: Fishing) =>
  !book?.heinz && TASK_IDS.every((id) => id === 'heinz' || tasks.includes(id))

export function payDoneTasks(fishing: Fishing) {
  const { tasks = [], tackle = [] } = fishing
  const done = TASK_IDS.filter(
    (id) => !tasks.includes(id) && TASKS[id].has(fishing) >= TASKS[id].needs,
  )
  if (!done.length) return { fishing, done, pays: 0 }
  return {
    fishing: {
      ...fishing,
      tasks: [...tasks, ...done],
      ...(done.includes('heinz') && {
        tackle: [...tackle, 'gold' as const],
      }),
    },
    done,
    pays: done.reduce((sum, id) => sum + TASKS[id].pays, 0),
  }
}

const countOf = (book: Fishing['book'], ids: ReadonlyArray<CatchId>) =>
  ids.reduce((sum, id) => sum + (book?.[id]?.count ?? 0), 0)

function recordsOfWhoeverHasFewer(book: Fishing['book']) {
  const records = new Map<string, number>()
  for (const id of caughtOf(book, () => true)) {
    const { by } = book![id]
    records.set(by, (records.get(by) ?? 0) + 1)
  }
  return [...records.values()].sort((one, other) => other - one)[1] ?? 0
}

type Unlock = {
  needs: number
  one: string
  more: string
  has: (fishing: Fishing) => number
}
export const UNLOCKS = {
  duck: {
    needs: 5,
    one: 'more fish',
    more: 'more fish',
    has: ({ book }) => countOf(book, FISH_IDS),
  },
  bucket: {
    needs: 15,
    one: 'more fish',
    more: 'more fish',
    has: ({ book }) => countOf(book, FISH_IDS),
  },
  magnet: {
    needs: 15,
    one: 'more piece of trash',
    more: 'more pieces of trash',
    has: ({ book }) => trashIn(book),
  },
  map: {
    needs: 12,
    one: 'more kind of fish',
    more: 'more kinds of fish',
    has: ({ book }) => caughtOf(book, () => true).length,
  },
  cheese: {
    needs: 4,
    one: 'more kind of fish that bites at night',
    more: 'more kinds of fish that bite at night',
    has: ({ book }) => caughtOf(book, ({ night }) => night === true).length,
  },
  flask: {
    needs: 5,
    one: 'more record for whoever has fewer',
    more: 'more records for whoever has fewer',
    has: ({ book }) => recordsOfWhoeverHasFewer(book),
  },
  boilies: {
    needs: 6,
    one: 'more kind of fish over 50 cm',
    more: 'more kinds of fish over 50 cm',
    has: ({ book }) =>
      FISH_IDS.filter((id) => (book?.[id]?.cm ?? 0) > 50).length,
  },
  hook: {
    needs: 50,
    one: 'more fish',
    more: 'more fish',
    has: ({ book }) => countOf(book, FISH_IDS),
  },
  gold: {
    needs: TASK_IDS.length,
    one: 'more task',
    more: 'more tasks',
    has: ({ tasks = [] }) => TASK_IDS.filter((id) => tasks.includes(id)).length,
  },
} as const satisfies Partial<Record<TackleId, Unlock>>
export type UnlockId = keyof typeof UNLOCKS
export const UNLOCK_IDS = Object.keys(UNLOCKS) as Array<UnlockId>

export function missingFor(id: UnlockId, fishing: Fishing) {
  const { needs, one, more, has }: Unlock = UNLOCKS[id]
  const count = Math.max(0, needs - has(fishing))
  return { count, of: count === 1 ? one : more, share: 1 - count / needs }
}

export function unlockTackle(fishing: Fishing) {
  const { tackle = [] } = fishing
  const unlocked = UNLOCK_IDS.filter(
    (id) => !tackle.includes(id) && missingFor(id, fishing).count === 0,
  )
  if (!unlocked.length) return { fishing, unlocked }
  return { fishing: { ...fishing, tackle: [...tackle, ...unlocked] }, unlocked }
}

type Bucket = NonNullable<Fishing['bucket']>
export function sellFrom(bucket: Bucket, sold: Bucket) {
  const left = [...bucket]
  let pays = 0
  for (const { kind, cm } of sold) {
    const index = left.findIndex((one) => one.kind === kind && one.cm === cm)
    if (index < 0 || !isCatch(kind)) return null
    left.splice(index, 1)
    pays += priceOf({ kind, cm })
  }
  return { left, pays }
}

type Has = ReadonlyArray<TackleId>
export const bucketHolds = (tackle: Has = []) =>
  tackle.includes('bucket') ? 8 : 5
const MAGNET_PAYS = 2
export const payFor = (id: CatchId, tackle: Has = []) => {
  const { junk, pays = 0 } = kindOf(id)
  return pays + (junk && tackle.includes('magnet') ? MAGNET_PAYS : 0)
}

export const TRASH_FOR_CLEANER_RIVER = [
  { at: 10, pays: 25 },
  { at: 25, pays: 50 },
  { at: 50, pays: 100 },
] as const
export const trashIn = (book: Fishing['book']) => countOf(book, JUNK_IDS)
export const riverCleanness = (book: Fishing['book']) =>
  TRASH_FOR_CLEANER_RIVER.filter(({ at }) => trashIn(book) >= at).length

export const isEquipped = (
  {
    fly = false,
    glow = false,
    cheese = false,
    map = false,
    boilies = false,
    ready = false,
    clean = 0,
  }: Omit<Cast, 'by' | 'water' | 'power' | 'at'>,
  fishing: Fishing,
) => {
  const { tackle = [], book } = fishing
  return (
    (!fly || tackle.includes('fly')) &&
    (!glow || tackle.includes('glow')) &&
    (!cheese || tackle.includes('cheese')) &&
    (!map || tackle.includes('map')) &&
    (!boilies || tackle.includes('boilies')) &&
    (!ready || onlyLastTaskLeft(fishing)) &&
    Number.isInteger(clean) &&
    clean >= 0 &&
    clean <= riverCleanness(book)
  )
}

const BROWSER_AHEAD_MS = 5_000
const LONGEST_MS = 10 * 60_000
export const FASTEST_CATCH_MS = 3_000

export const isBelievable = (
  { power, at }: Pick<Cast, 'power' | 'at'>,
  last: number | undefined,
  now: number,
) =>
  Number.isInteger(at) &&
  power >= 0 &&
  power <= 1 &&
  at <= now + BROWSER_AHEAD_MS &&
  at > now - LONGEST_MS &&
  (last === undefined || at >= last + FASTEST_CATCH_MS)

export function newsOf(
  book: Fishing['book'],
  { kind, cm }: Catch,
): 'first' | 'record' | null {
  const page = book?.[kind]
  if (!page) return 'first'
  return !kindOf(kind).junk && cm > page.cm ? 'record' : null
}

export function withCatchInBook(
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

export function petVerdictOn(flat: string, kind: CatchId): Verdict {
  const taste = steadyRandom(`${flat} likes ${kind}`)
  return taste < 0.25 ? 'refused' : taste > 0.78 ? 'loved' : 'ate'
}

export function mealOf({ kind, cm }: Catch, verdict: Verdict): number {
  const size = Math.min(1, gramsOf({ kind, cm }) / 400)
  return Math.round((verdict === 'loved' ? 25 : 12) + 22 * size)
}
