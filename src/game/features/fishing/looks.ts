import type { CatchId } from '../../../../convex/lib/fishing.ts'

/** What each fish looks like, for the picture in the book and for the body. */

type Fin = {
  /** Where it begins and ends, from 0 at the nose to 1 at the tail. */
  from: number
  to: number
  /** How far it stands out, in parts of the length. */
  high: number
  /** Spines that stick out of it. */
  spiny?: true
  /** Highest at its end and not at its beginning. */
  sail?: true
  color?: string
}
type Mark =
  | { is: 'bars'; color: string; count: number; wide: number }
  | {
      is: 'spots'
      color: string
      count: number
      size: number
      /** A ring around each. */
      ring?: string
      /** How far down they go, from 0 for the back to 1 for the belly. */
      down?: number
    }
  | { is: 'stripe'; color: string; at: number; wide: number }
  | { is: 'patches'; color: string; count: number; size: number }
  /** A few huge scales. */
  | { is: 'mirrors' }

export type FishLook = {
  /** How high it is, next to its length without the tail. */
  deep: number
  /** Where it is highest, from the nose to the tail. */
  hump: number
  /** How high it is where the tail begins, in parts of its height. */
  root: number
  /** How much of its height is above the middle. */
  arch: number
  /** From 0 for a pointed nose to 1 for a blunt one. */
  blunt: number
  /** How wide it is, next to its height. */
  thick: number
  back: string
  side: string
  belly: string
  fins: string
  eye: string
  /** Next to the usual size. */
  eyes?: number
  /** Next to the usual contrast. 0 for bare skin. */
  scales: number
  tail: 'forked' | 'straight' | 'round' | 'point' | 'shark'
  top: ReadonlyArray<Fin>
  under: ReadonlyArray<Fin>
  marks?: ReadonlyArray<Mark>
  /** How long they are, from the front ones to those behind. */
  whiskers?: ReadonlyArray<number>
  /** The lower jaw, or the nose, sticks out. */
  jaw?: 'under' | 'over' | 'beak'
}

const fin = (
  from: number,
  to: number,
  high: number,
  more: Partial<Fin> = {},
): Fin => ({ from, to, high, ...more })

/** Most of the fish in a river are cousins of the roach. */
const COUSIN: FishLook = {
  deep: 0.29,
  hump: 0.4,
  root: 0.3,
  arch: 0.54,
  blunt: 0.45,
  thick: 0.5,
  back: '#4d5f55',
  side: '#c3cdc6',
  belly: '#f1f2ea',
  fins: '#a9623f',
  eye: '#c9512e',
  scales: 1,
  tail: 'forked',
  top: [fin(0.46, 0.6, 0.15)],
  under: [fin(0.48, 0.55, 0.09), fin(0.7, 0.84, 0.09)],
}
const TROUT: FishLook = {
  ...COUSIN,
  deep: 0.24,
  hump: 0.42,
  root: 0.42,
  arch: 0.5,
  blunt: 0.55,
  thick: 0.56,
  eye: '#d8b04a',
  scales: 0.25,
  tail: 'straight',
  // The small one at the back has no bones in it.
  top: [fin(0.44, 0.58, 0.11), fin(0.82, 0.87, 0.045)],
  under: [fin(0.54, 0.61, 0.08), fin(0.74, 0.84, 0.09)],
}
const PERCH: FishLook = {
  ...COUSIN,
  deep: 0.31,
  hump: 0.36,
  root: 0.27,
  arch: 0.58,
  blunt: 0.4,
  eye: '#e0a93a',
  scales: 0.7,
  top: [fin(0.28, 0.58, 0.14, { spiny: true }), fin(0.61, 0.82, 0.11)],
  under: [fin(0.32, 0.4, 0.13), fin(0.68, 0.8, 0.11)],
}
const CARP: FishLook = {
  ...COUSIN,
  deep: 0.36,
  hump: 0.38,
  root: 0.32,
  arch: 0.6,
  blunt: 0.6,
  thick: 0.56,
  back: '#4c4325',
  side: '#a9853c',
  belly: '#e6cf8f',
  fins: '#7d5a33',
  eye: '#d59b34',
  top: [fin(0.4, 0.78, 0.13)],
  under: [fin(0.44, 0.52, 0.11), fin(0.74, 0.83, 0.11)],
  whiskers: [0.03, 0.05],
}
const LOACH: FishLook = {
  ...COUSIN,
  deep: 0.14,
  hump: 0.3,
  root: 0.62,
  arch: 0.5,
  blunt: 0.6,
  thick: 0.8,
  back: '#6e5c3a',
  side: '#b59c67',
  belly: '#ecdfb8',
  fins: '#b99f69',
  eye: '#c9a24a',
  eyes: 0.8,
  scales: 0,
  tail: 'round',
  top: [fin(0.48, 0.6, 0.08)],
  under: [fin(0.5, 0.57, 0.06), fin(0.76, 0.84, 0.06)],
  whiskers: [0.045, 0.055, 0.04],
}
const CATFISH: FishLook = {
  ...COUSIN,
  deep: 0.2,
  hump: 0.24,
  root: 0.3,
  arch: 0.48,
  blunt: 0.75,
  thick: 0.95,
  back: '#2f3228',
  side: '#6a6a4e',
  belly: '#d9d2b4',
  fins: '#4a4a39',
  eye: '#b9a45c',
  eyes: 0.5,
  scales: 0,
  tail: 'round',
  top: [fin(0.3, 0.35, 0.07)],
  under: [fin(0.38, 0.45, 0.07), fin(0.5, 0.97, 0.07)],
  marks: [{ is: 'patches', color: '#3c3d2f', count: 26, size: 0.03 }],
  whiskers: [0.24, 0.09, 0.07],
  jaw: 'under',
}
const EEL: FishLook = {
  ...COUSIN,
  deep: 0.085,
  hump: 0.3,
  root: 0.4,
  arch: 0.5,
  blunt: 0.35,
  thick: 0.92,
  back: '#2f3324',
  side: '#6b6a3a',
  belly: '#e7dca0',
  fins: '#4b4a2c',
  eye: '#d6b65a',
  scales: 0,
  tail: 'point',
  top: [fin(0.32, 1, 0.03)],
  under: [fin(0.46, 1, 0.03)],
}

export type JunkId =
  | 'boot'
  | 'bottle'
  | 'box'
  | 'can'
  | 'chest'
  | 'duck'
  | 'gnome'
  | 'phone'
  | 'tyre'
export type FishId = Exclude<CatchId, JunkId>
export const LOOKS: Record<FishId, FishLook> = {
  roach: COUSIN,
  rudd: {
    ...COUSIN,
    deep: 0.33,
    back: '#5b5a34',
    side: '#d9b75c',
    fins: '#d23f22',
    eye: '#e0a52f',
    top: [fin(0.52, 0.65, 0.14)],
    jaw: 'under',
  },
  bleak: {
    ...COUSIN,
    deep: 0.2,
    back: '#4f7c7d',
    side: '#dfe8ea',
    belly: '#fafbf8',
    fins: '#aeb7ae',
    eye: '#d9d6b4',
    eyes: 1.25,
    scales: 0.5,
    top: [fin(0.56, 0.66, 0.1)],
    jaw: 'under',
  },
  dace: {
    ...COUSIN,
    deep: 0.22,
    back: '#556268',
    side: '#cfd6d4',
    fins: '#c0ae7d',
    eye: '#d9c66b',
  },
  chub: {
    ...COUSIN,
    deep: 0.25,
    root: 0.42,
    blunt: 0.7,
    thick: 0.66,
    back: '#4d4e33',
    side: '#c4b98a',
    fins: '#b5492d',
    eye: '#d7b04c',
    scales: 1.7,
  },
  gudgeon: {
    ...LOACH,
    deep: 0.2,
    root: 0.38,
    thick: 0.66,
    back: '#66633f',
    side: '#b9b48d',
    scales: 0.7,
    tail: 'forked',
    top: [fin(0.42, 0.54, 0.12)],
    marks: [
      { is: 'spots', color: '#3b4148', count: 9, size: 0.018, down: 0.5 },
    ],
    whiskers: [0.05],
    jaw: 'over',
  },
  bream: {
    ...COUSIN,
    deep: 0.42,
    hump: 0.4,
    root: 0.24,
    arch: 0.6,
    thick: 0.36,
    back: '#4c4a33',
    side: '#b59a5e',
    belly: '#e8dcb4',
    fins: '#5e5b4c',
    eye: '#d6bf6a',
    top: [fin(0.5, 0.6, 0.17)],
    under: [fin(0.42, 0.49, 0.1), fin(0.64, 0.92, 0.11)],
    jaw: 'over',
  },
  'silver-bream': {
    ...COUSIN,
    deep: 0.39,
    root: 0.25,
    arch: 0.58,
    thick: 0.38,
    back: '#5d6a70',
    side: '#d5dcdc',
    fins: '#b98b77',
    eye: '#dcd4a4',
    eyes: 1.35,
    top: [fin(0.48, 0.59, 0.16)],
    under: [fin(0.44, 0.51, 0.1), fin(0.64, 0.88, 0.1)],
  },
  bitterling: {
    ...COUSIN,
    deep: 0.36,
    back: '#5d7a6d',
    side: '#c9c6cc',
    belly: '#f0b9ae',
    fins: '#cf6b55',
    eye: '#d8543a',
    eyes: 1.4,
    marks: [{ is: 'stripe', color: '#1fa39a', at: 0.5, wide: 0.07 }],
  },
  ide: {
    ...COUSIN,
    deep: 0.27,
    back: '#4a5560',
    side: '#c5bd9d',
    fins: '#b84a36',
    eye: '#e0bd55',
    blunt: 0.62,
    thick: 0.6,
  },
  asp: {
    ...COUSIN,
    deep: 0.22,
    root: 0.32,
    blunt: 0.2,
    back: '#3f5054',
    side: '#cdd5d0',
    fins: '#8c5f4e',
    eye: '#dcc874',
    eyes: 0.8,
    top: [fin(0.52, 0.63, 0.15)],
    under: [fin(0.48, 0.55, 0.09), fin(0.7, 0.86, 0.11)],
    jaw: 'under',
  },
  nase: {
    ...COUSIN,
    deep: 0.23,
    back: '#54605b',
    side: '#c9cfc7',
    fins: '#d1694a',
    eye: '#d8c36a',
    jaw: 'beak',
  },
  barbel: {
    ...COUSIN,
    deep: 0.2,
    hump: 0.34,
    root: 0.42,
    arch: 0.62,
    blunt: 0.3,
    thick: 0.72,
    back: '#5a4f2c',
    side: '#b99f5f',
    belly: '#efe2bd',
    fins: '#b2673c',
    eye: '#cda449',
    eyes: 0.75,
    whiskers: [0.06, 0.07],
    jaw: 'over',
  },
  minnow: {
    ...COUSIN,
    deep: 0.21,
    blunt: 0.6,
    thick: 0.7,
    back: '#55603f',
    side: '#c5b57b',
    belly: '#f0d9c4',
    fins: '#c9ae7d',
    eye: '#d9c06a',
    eyes: 1.4,
    scales: 0.2,
    marks: [
      { is: 'bars', color: '#424a2c', count: 11, wide: 0.02 },
      { is: 'stripe', color: '#d9b14c', at: 0.42, wide: 0.05 },
    ],
  },
  stickleback: {
    ...COUSIN,
    deep: 0.25,
    root: 0.14,
    blunt: 0.25,
    back: '#33576b',
    side: '#a9bdb3',
    belly: '#d6452f',
    fins: '#cbbf9c',
    eye: '#35a6b0',
    eyes: 1.7,
    scales: 0,
    tail: 'straight',
    top: [
      fin(0.3, 0.34, 0.09, { spiny: true }),
      fin(0.42, 0.46, 0.1, { spiny: true }),
      fin(0.6, 0.86, 0.08),
    ],
    under: [fin(0.42, 0.45, 0.07, { spiny: true }), fin(0.66, 0.86, 0.07)],
    marks: [{ is: 'bars', color: '#5e7a78', count: 12, wide: 0.012 }],
  },
  bullhead: {
    ...LOACH,
    deep: 0.23,
    hump: 0.2,
    root: 0.26,
    blunt: 0.85,
    thick: 1.15,
    back: '#4f4129',
    side: '#927a4c',
    belly: '#dccfa8',
    fins: '#a58d5c',
    eyes: 1.3,
    top: [fin(0.3, 0.46, 0.07), fin(0.5, 0.88, 0.09)],
    under: [fin(0.3, 0.36, 0.09), fin(0.56, 0.86, 0.07)],
    marks: [{ is: 'patches', color: '#3d311d', count: 16, size: 0.04 }],
    whiskers: [],
  },
  loach: {
    ...LOACH,
    marks: [{ is: 'patches', color: '#5a4a2a', count: 22, size: 0.03 }],
  },
  'spined-loach': {
    ...LOACH,
    deep: 0.12,
    back: '#8d7a52',
    side: '#dccb9e',
    belly: '#f5ecd0',
    marks: [
      { is: 'spots', color: '#5d4727', count: 15, size: 0.02, down: 0.5 },
      { is: 'patches', color: '#7c6437', count: 18, size: 0.014 },
    ],
    whiskers: [0.02, 0.025],
  },
  weatherfish: {
    ...LOACH,
    deep: 0.11,
    back: '#4a3a1f',
    side: '#c2974a',
    belly: '#e7b765',
    top: [fin(0.56, 0.66, 0.06)],
    marks: [
      { is: 'stripe', color: '#3b2b16', at: 0.46, wide: 0.24 },
      { is: 'stripe', color: '#4d3a1d', at: 0.8, wide: 0.07 },
    ],
    whiskers: [0.04, 0.045, 0.045, 0.03, 0.03],
  },
  smelt: {
    ...TROUT,
    deep: 0.16,
    root: 0.36,
    blunt: 0.25,
    back: '#7b8d72',
    side: '#dfe7e4',
    belly: '#f7f8f4',
    fins: '#c9cdbb',
    eye: '#dfe0c8',
    eyes: 1.35,
    tail: 'forked',
    jaw: 'under',
  },
  'brown-trout': {
    ...TROUT,
    back: '#4f4322',
    side: '#c0963f',
    belly: '#f0dfa6',
    fins: '#b28a4b',
    marks: [
      { is: 'spots', color: '#2b2215', count: 46, size: 0.012, down: 0.5 },
      {
        is: 'spots',
        color: '#c8311f',
        ring: '#efe0c0',
        count: 15,
        size: 0.012,
        down: 0.72,
      },
    ],
  },
  'rainbow-trout': {
    ...TROUT,
    back: '#4e6a55',
    side: '#c3ccc2',
    fins: '#8d9a80',
    marks: [
      { is: 'stripe', color: '#e0617a', at: 0.5, wide: 0.17 },
      { is: 'spots', color: '#1f2a24', count: 95, size: 0.007, down: 0.62 },
    ],
  },
  'brook-trout': {
    ...TROUT,
    back: '#34432f',
    side: '#66775a',
    belly: '#e8763a',
    fins: '#d2502f',
    marks: [
      { is: 'spots', color: '#dccf86', count: 60, size: 0.011, down: 0.6 },
      {
        is: 'spots',
        color: '#d23a3a',
        ring: '#6fa3cf',
        count: 14,
        size: 0.011,
        down: 0.7,
      },
    ],
  },
  grayling: {
    ...TROUT,
    root: 0.32,
    blunt: 0.35,
    back: '#4e5a67',
    side: '#b3bcbd',
    fins: '#8f8a9c',
    scales: 1.1,
    tail: 'forked',
    top: [
      fin(0.28, 0.56, 0.21, { sail: true, color: '#8c4a76' }),
      fin(0.84, 0.88, 0.04),
    ],
    marks: [
      { is: 'spots', color: '#22282d', count: 16, size: 0.008, down: 0.45 },
    ],
  },
  'sea-trout': {
    ...TROUT,
    back: '#4a5b63',
    side: '#d2d9db',
    fins: '#747f82',
    marks: [
      { is: 'spots', color: '#1e2428', count: 42, size: 0.011, down: 0.62 },
    ],
  },
  salmon: {
    ...TROUT,
    deep: 0.23,
    root: 0.33,
    blunt: 0.3,
    back: '#33505f',
    side: '#cfd9de',
    fins: '#59666c',
    tail: 'forked',
    marks: [
      { is: 'spots', color: '#1b2328', count: 20, size: 0.01, down: 0.38 },
    ],
  },
  // The hump is where its German name comes from.
  'pink-salmon': {
    ...TROUT,
    deep: 0.33,
    arch: 0.68,
    hump: 0.36,
    root: 0.27,
    blunt: 0.25,
    back: '#4f5d58',
    side: '#d99aa0',
    belly: '#f2e9e2',
    fins: '#6f6a63',
    tail: 'forked',
    marks: [
      { is: 'spots', color: '#272c2b', count: 34, size: 0.013, down: 0.36 },
    ],
  },
  huchen: {
    ...TROUT,
    deep: 0.185,
    root: 0.42,
    blunt: 0.45,
    thick: 0.85,
    back: '#6b4a38',
    side: '#c98a63',
    belly: '#efe0cf',
    fins: '#a2573f',
    marks: [
      { is: 'spots', color: '#2a1c18', count: 46, size: 0.008, down: 0.6 },
    ],
  },
  perch: {
    ...PERCH,
    back: '#3f4a22',
    side: '#a9aa52',
    belly: '#f0ecd2',
    fins: '#e2552a',
    marks: [{ is: 'bars', color: '#2b3318', count: 7, wide: 0.034 }],
  },
  ruffe: {
    ...PERCH,
    deep: 0.26,
    blunt: 0.7,
    back: '#6a6136',
    side: '#b8a56a',
    belly: '#eee3c2',
    fins: '#b8a273',
    eye: '#7f86c9',
    eyes: 1.5,
    top: [fin(0.28, 0.84, 0.13, { spiny: true })],
    marks: [{ is: 'spots', color: '#4b4122', count: 60, size: 0.007 }],
  },
  zander: {
    ...PERCH,
    deep: 0.21,
    root: 0.36,
    blunt: 0.2,
    back: '#4a5440',
    side: '#aeb193',
    belly: '#f1eedd',
    fins: '#98967a',
    eye: '#dfe6df',
    eyes: 1.35,
    marks: [{ is: 'bars', color: '#525a40', count: 9, wide: 0.026 }],
  },
  'pumpkin-seed': {
    ...PERCH,
    deep: 0.46,
    hump: 0.42,
    root: 0.24,
    arch: 0.52,
    thick: 0.36,
    back: '#4a6a4c',
    side: '#d08a35',
    belly: '#f2a22e',
    fins: '#6d8a86',
    eye: '#c3402b',
    eyes: 1.2,
    top: [fin(0.3, 0.6, 0.12, { spiny: true }), fin(0.6, 0.86, 0.14)],
    marks: [
      { is: 'spots', color: '#2d9fb4', count: 55, size: 0.013 },
      { is: 'patches', color: '#e36a24', count: 14, size: 0.016 },
    ],
  },
  carp: { ...CARP, scales: 2 },
  'mirror-carp': {
    ...CARP,
    deep: 0.39,
    side: '#b08c4b',
    scales: 0,
    marks: [{ is: 'mirrors' }],
  },
  koi: {
    ...CARP,
    deep: 0.31,
    back: '#f3efe6',
    side: '#faf7ef',
    belly: '#ffffff',
    fins: '#efe7da',
    eye: '#5b4a40',
    scales: 0.6,
    marks: [
      { is: 'patches', color: '#df4a1f', count: 7, size: 0.1 },
      { is: 'patches', color: '#22201f', count: 5, size: 0.035 },
    ],
  },
  'crucian-carp': {
    ...CARP,
    deep: 0.48,
    hump: 0.42,
    root: 0.26,
    thick: 0.42,
    back: '#6b5524',
    side: '#c79b3f',
    fins: '#8d6334',
    tail: 'straight',
    whiskers: [],
    scales: 1.6,
  },
  goldfish: {
    ...CARP,
    deep: 0.38,
    back: '#d9581a',
    side: '#f58a26',
    belly: '#fbc15c',
    fins: '#f79a45',
    eye: '#3b2a20',
    eyes: 1.4,
    whiskers: [],
    scales: 1.3,
  },
  'grass-carp': {
    ...COUSIN,
    deep: 0.23,
    root: 0.44,
    blunt: 0.7,
    thick: 0.72,
    back: '#5b5b3a',
    side: '#c5bb8c',
    fins: '#77745a',
    eye: '#cdb769',
    eyes: 0.75,
    scales: 2.1,
  },
  tench: {
    ...CARP,
    deep: 0.31,
    root: 0.48,
    back: '#2e3a1c',
    side: '#74803a',
    belly: '#c9b35d',
    fins: '#39422a',
    eye: '#d8402a',
    eyes: 0.8,
    scales: 0.35,
    tail: 'straight',
    top: [fin(0.46, 0.6, 0.15)],
    whiskers: [0.025],
  },
  pike: {
    ...COUSIN,
    deep: 0.17,
    hump: 0.5,
    root: 0.42,
    arch: 0.5,
    blunt: 0.1,
    thick: 0.62,
    back: '#3a4522',
    side: '#7f8a3e',
    belly: '#efe9c4',
    fins: '#a5793c',
    eye: '#e2c24c',
    scales: 0.3,
    // Far back, like the feathers on an arrow.
    top: [fin(0.76, 0.9, 0.11)],
    under: [fin(0.52, 0.58, 0.07), fin(0.78, 0.91, 0.1)],
    marks: [{ is: 'spots', color: '#e3dc93', count: 70, size: 0.014 }],
    jaw: 'under',
  },
  sturgeon: {
    ...COUSIN,
    deep: 0.16,
    hump: 0.3,
    root: 0.28,
    arch: 0.56,
    blunt: 0.05,
    thick: 0.9,
    back: '#3d4342',
    side: '#8d8a7d',
    belly: '#ebe5d3',
    fins: '#6d6c63',
    eye: '#a99a62',
    eyes: 0.5,
    scales: 0,
    tail: 'shark',
    top: [fin(0.78, 0.88, 0.09)],
    under: [fin(0.62, 0.69, 0.06), fin(0.82, 0.89, 0.06)],
    marks: [
      { is: 'spots', color: '#d8d2bd', count: 13, size: 0.016, down: 0.1 },
      { is: 'spots', color: '#cfc8b0', count: 26, size: 0.009, down: 0.55 },
    ],
    whiskers: [0.03, 0.03],
    jaw: 'over',
  },
  catfish: CATFISH,
  'brown-bullhead': {
    ...CATFISH,
    deep: 0.25,
    root: 0.42,
    thick: 0.85,
    back: '#3a2f20',
    side: '#80673c',
    belly: '#e6cf8a',
    tail: 'straight',
    top: [fin(0.32, 0.4, 0.14), fin(0.82, 0.88, 0.05)],
    under: [fin(0.5, 0.57, 0.07), fin(0.64, 0.86, 0.09)],
    whiskers: [0.13, 0.08, 0.06, 0.05],
  },
  burbot: {
    ...CATFISH,
    deep: 0.18,
    root: 0.3,
    thick: 0.85,
    back: '#4b3f22',
    side: '#957d43',
    belly: '#e9dcb0',
    fins: '#7d6839',
    eyes: 0.8,
    top: [fin(0.34, 0.42, 0.06), fin(0.45, 0.97, 0.07)],
    under: [fin(0.28, 0.34, 0.08), fin(0.5, 0.97, 0.06)],
    marks: [{ is: 'patches', color: '#3a2f17', count: 34, size: 0.035 }],
    // One, in the middle of its chin.
    whiskers: [0.05],
  },
  eel: EEL,
  lamprey: {
    ...EEL,
    deep: 0.075,
    back: '#4b5560',
    side: '#8e9797',
    belly: '#ece6d2',
    fins: '#a59d80',
    eye: '#cfd2c0',
    top: [fin(0.5, 0.66, 0.035), fin(0.7, 1, 0.05)],
    under: [fin(0.86, 1, 0.03)],
    // The other seven eyes.
    marks: [{ is: 'mirrors' }],
  },
}
