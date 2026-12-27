import { kindOf } from '../../../../convex/lib/rental.ts'
import { trickOf } from '../rental/tricks.ts'
import type { TrickMove } from '../rental/tricks.ts'
import type { PoseId } from './poses.ts'

type Move = {
  clip: string
  pose?: PoseId
  walks?: true
  loops?: true
  kneels?: true
  reaches?: 'bowl' | 'floor' | 'hand'
  falls?: true
  holds?: true
  quick?: true
}

export const MOVES = {
  jump: { clip: 'Jump', quick: true },
  roll: { clip: 'Roll', quick: true },
  hop: { clip: 'Hop', quick: true },
  wave: { clip: 'Wave' },
  cheer: { clip: 'Cheer' },
  clap: { clip: 'Clap', loops: true },
  laugh: { clip: 'Laugh', loops: true },
  dance: { clip: 'Dance', loops: true },
  groove: { clip: 'Groove', loops: true },
  shrug: { clip: 'Shrug' },
  no: { clip: 'No' },
  sulk: { clip: 'Sulk', loops: true },
  argue: { clip: 'Argue', loops: true },
  sad: { clip: 'Sad', loops: true },
  stretch: { clip: 'Stretch' },
  phone: { clip: 'Phone', pose: 'phone', loops: true },
  text: { clip: 'Idle', pose: 'text', loops: true },
  rummage: { clip: 'Idle', pose: 'reach', loops: true },
  stir: { clip: 'Idle', pose: 'stir', loops: true },
  scrub: { clip: 'Idle', pose: 'scrub', loops: true },
  bend: { clip: 'Crouch', pose: 'reach', loops: true },
  kneel: { clip: 'Idle', loops: true, kneels: true },
  serve: { clip: 'Idle', loops: true, kneels: true, reaches: 'bowl' },
  tease: { clip: 'Idle', loops: true, kneels: true, reaches: 'floor' },
  treat: { clip: 'Idle', loops: true, kneels: true, holds: true },
  squeeze: { clip: 'Idle', loops: true, kneels: true, holds: true },
  tug: { clip: 'Idle', loops: true, quick: true },
  tend: { clip: 'Idle', loops: true, kneels: true, reaches: 'floor' },
  point: { clip: 'Idle', pose: 'point', loops: true },
  collapse: { clip: 'Idle', loops: true, quick: true, falls: true },
  comfort: { clip: 'Idle', loops: true, kneels: true, reaches: 'hand' },
  toe: { clip: 'Idle', pose: 'toe', loops: true, quick: true },
  'hand-left': { clip: 'Idle', pose: 'handLeft', loops: true, walks: true },
  'hand-right': { clip: 'Idle', pose: 'handRight', loops: true, walks: true },
  push: { clip: 'Idle', pose: 'push', loops: true, walks: true },
  drink: { clip: 'Idle', loops: true, walks: true },
  sleepwalk: { clip: 'Idle', pose: 'sleepwalk', loops: true, walks: true },
  drive: { clip: 'Sit', pose: 'wheel', loops: true, quick: true },
  ride: { clip: 'Sit', loops: true, quick: true },
  'race-red': { clip: 'Sit', pose: 'wheel', loops: true, quick: true },
  'race-blue': { clip: 'Sit', pose: 'wheel', loops: true, quick: true },
  'e-bike': { clip: 'Idle', loops: true, quick: true },
  'e-scooter': { clip: 'Idle', loops: true, quick: true },
  bike: { clip: 'Idle', loops: true, quick: true },
  'fish-rod': { clip: 'Idle', loops: true },
  'fish-back': { clip: 'Idle', loops: true },
  fish: { clip: 'Idle', loops: true },
  'fish-reel': { clip: 'Idle', loops: true },
  'fish-show': { clip: 'Idle', loops: true },
  coaster: { clip: 'Sit', pose: 'bar', loops: true, quick: true },
  'coaster-up': { clip: 'Sit', pose: 'handsUp', loops: true, quick: true },
  arms: { clip: 'Idle', pose: 'arms', loops: true },
  'hug-over': { clip: 'Idle', pose: 'hugOver', loops: true },
  'hug-under': { clip: 'Idle', pose: 'hugUnder', loops: true },
  crossed: { clip: 'Idle', pose: 'crossed', loops: true },
  windup: { clip: 'Idle', pose: 'windup', loops: true },
  'bowl-aim': { clip: 'Idle', loops: true },
  throw: { clip: 'Idle', pose: 'throw', loops: true },
  shoot: { clip: 'Idle', pose: 'shoot', loops: true },
  dress: { clip: 'Idle', loops: true },
  sit: { clip: 'Sit', loops: true },
  'sit-phone': { clip: 'Sit', pose: 'phone', loops: true },
  'sit-stroke': { clip: 'Sit', pose: 'lap', loops: true },
  'sit-stroke-high': { clip: 'Sit', pose: 'lapHigh', loops: true },
  'sit-stroke-low': { clip: 'Sit', pose: 'lapLow', loops: true },
  'sit-hold-left': { clip: 'Sit', pose: 'holdLeft', loops: true },
  'sit-hold-right': { clip: 'Sit', pose: 'holdRight', loops: true },
  'sit-eat': { clip: 'Sit', pose: 'eat', loops: true },
  'sit-drink': { clip: 'Sit', loops: true },
  'sit-text': { clip: 'Sit', pose: 'text', loops: true },
  lie: { clip: 'Idle', loops: true },
} satisfies Record<string, Move>

export type MoveId = keyof typeof MOVES | TrickMove
export type Doing = { id: MoveId; count: number }

const RESTING: ReadonlyArray<string> = [
  'lie',
  ...Object.keys(MOVES).filter((id) => id === 'sit' || id.startsWith('sit-')),
]
export const isResting = (id: string | undefined) =>
  id !== undefined && RESTING.includes(id)

export const moveOf = (id: MoveId): Move =>
  MOVES[kindOf(id) ?? (id as keyof typeof MOVES)]
const isMove = (id: string): id is MoveId =>
  Object.hasOwn(MOVES, id) || trickOf(id) !== null

export type Signal = { id: string; count: number }
export const CROUCH = 'crouch'

export const readSignal = (signal: Signal | null | undefined) => ({
  crouching: signal?.id === CROUCH,
  doing:
    signal && isMove(signal.id) ? { id: signal.id, count: signal.count } : null,
})
