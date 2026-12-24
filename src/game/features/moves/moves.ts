import type { PoseId } from './poses.ts'

/**
 * Everything a body can do besides standing and going somewhere. To add a move,
 * put its animation in `src/assets/models/moves.glb` and a line in here.
 */
type Move = {
  /** The animation's name in `src/assets/models/moves.glb`. */
  clip: string
  /** What the arms and head do on top of the animation. See poses.ts. */
  pose?: PoseId
  /** Goes on while walking, with the legs doing the walking. */
  walks?: true
  /** Goes on until the player does something else. */
  loops?: true
  /** On both knees, with the body leaning over whatever is there. */
  kneels?: true
  /** What the right hand does meanwhile, in front of the knees. */
  reaches?: 'bowl' | 'floor' | 'hand'
  /** Goes down onto the floor and stays there. */
  falls?: true
  /** What they carry is in their right hand, where the feature draws it. */
  holds?: true
  /** Blends in and out in an instant, because the body is already moving. */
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
  /** Looking at the phone instead of talking into it. */
  text: { clip: 'Idle', pose: 'text', loops: true },
  /** With a hand in the fridge or the cupboard, and the door open. */
  rummage: { clip: 'Idle', pose: 'reach', loops: true },
  /** Round and round in the pan, with a spoon. */
  stir: { clip: 'Idle', pose: 'stir', loops: true },
  /** The same over a plate in the sink. */
  scrub: { clip: 'Idle', pose: 'scrub', loops: true },
  /** Down to the floor, to pick something up. */
  bend: { clip: 'Crouch', pose: 'reach', loops: true },
  /** Down on both knees beside the pet. */
  kneel: { clip: 'Idle', loops: true, kneels: true },
  /** The same with a hand on the bowl, or with fingers for it to catch. */
  serve: { clip: 'Idle', loops: true, kneels: true, reaches: 'bowl' },
  tease: { clip: 'Idle', loops: true, kneels: true, reaches: 'floor' },
  /** With a cream tube held out to the pet, and squeezing it. See features/treats. */
  treat: { clip: 'Idle', loops: true, kneels: true, holds: true },
  squeeze: { clip: 'Idle', loops: true, kneels: true, holds: true },
  /** Pulls the thread out of the pet's paws. See features/thread. */
  tug: { clip: 'Idle', loops: true, quick: true },
  /** Busy with something on the ground, such as a pumpkin or a radio. */
  tend: { clip: 'Idle', loops: true, kneels: true, reaches: 'floor' },
  point: { clip: 'Idle', pose: 'point', loops: true },
  /** The legs give in. See features/death/fall.ts. */
  collapse: { clip: 'Idle', loops: true, quick: true, falls: true },
  /** Beside somebody on the floor, holding their hand. */
  comfort: { clip: 'Idle', loops: true, kneels: true, reaches: 'hand' },
  /** Hopping on one foot and holding the other, after it met the furniture. */
  toe: { clip: 'Idle', pose: 'toe', loops: true, quick: true },
  /** Holding hands with someone beside you, on your left or on your right. */
  'hand-left': { clip: 'Idle', pose: 'handLeft', loops: true, walks: true },
  'hand-right': { clip: 'Idle', pose: 'handRight', loops: true, walks: true },
  /** Both hands on something heavy, such as the armchair. */
  push: { clip: 'Idle', pose: 'push', loops: true, walks: true },
  /** What both hands hold goes up to the mouth. See world/person.tsx. */
  drink: { clip: 'Idle', loops: true, walks: true },
  /** Arms stretched out, on the way through the flat at night. */
  sleepwalk: { clip: 'Idle', pose: 'sleepwalk', loops: true, walks: true },
  // In the car. See features/driving.
  drive: { clip: 'Sit', pose: 'wheel', loops: true, quick: true },
  ride: { clip: 'Sit', loops: true, quick: true },
  // On wheels from the street. See features/rental.
  'e-bike': { clip: 'Idle', loops: true, quick: true },
  'e-scooter': { clip: 'Idle', loops: true, quick: true },
  // With a rod at the water, and then with what was on it. See features/fishing.
  'fish-rod': { clip: 'Idle', loops: true },
  'fish-back': { clip: 'Idle', loops: true },
  fish: { clip: 'Idle', loops: true },
  'fish-reel': { clip: 'Idle', loops: true },
  'fish-show': { clip: 'Idle', loops: true },
  // On the roller coaster. See features/heidepark.
  coaster: { clip: 'Sit', pose: 'bar', loops: true, quick: true },
  'coaster-up': { clip: 'Sit', pose: 'handsUp', loops: true, quick: true },
  // Arguing and making up. See features/anger.
  arms: { clip: 'Idle', pose: 'arms', loops: true },
  'hug-over': { clip: 'Idle', pose: 'hugOver', loops: true },
  'hug-under': { clip: 'Idle', pose: 'hugUnder', loops: true },
  crossed: { clip: 'Idle', pose: 'crossed', loops: true },
  windup: { clip: 'Idle', pose: 'windup', loops: true },
  throw: { clip: 'Idle', pose: 'throw', loops: true },
  /** A fist going up and down: rock, paper, scissors. See features/settle. */
  shoot: { clip: 'Idle', pose: 'shoot', loops: true },
  /** At the open closet. Your partner's browser opens its doors for it. */
  dress: { clip: 'Idle', loops: true },
  // These need a seat under them. See world/seats.ts.
  sit: { clip: 'Sit', loops: true },
  'sit-phone': { clip: 'Sit', pose: 'phone', loops: true },
  /** The pet is on your lap. */
  'sit-stroke': { clip: 'Sit', pose: 'lap', loops: true },
  'sit-stroke-high': { clip: 'Sit', pose: 'lapHigh', loops: true },
  'sit-stroke-low': { clip: 'Sit', pose: 'lapLow', loops: true },
  /** An arm around a big dog that lies beside you. */
  'sit-hold-left': { clip: 'Sit', pose: 'holdLeft', loops: true },
  'sit-hold-right': { clip: 'Sit', pose: 'holdRight', loops: true },
  'sit-eat': { clip: 'Sit', pose: 'eat', loops: true },
  'sit-drink': { clip: 'Sit', loops: true },
  'sit-text': { clip: 'Sit', pose: 'text', loops: true },
  lie: { clip: 'Idle', loops: true },
} satisfies Record<string, Move>

export type MoveId = keyof typeof MOVES
/** `count` tells two waves in a row apart from one. */
export type Doing = { id: MoveId; count: number }

const RESTING: ReadonlyArray<string> = [
  'lie',
  ...Object.keys(MOVES).filter((id) => id === 'sit' || id.startsWith('sit-')),
]
/** Whether somebody who does this has a seat under them. */
export const isResting = (id: string | undefined) =>
  id !== undefined && RESTING.includes(id)

export const moveOf = (id: MoveId): Move => MOVES[id]
const isMove = (id: string): id is MoveId => Object.hasOwn(MOVES, id)

/** What the partner's browser is told, besides where you are. */
export type Signal = { id: string; count: number }
export const CROUCH = 'crouch'

/** Reads a signal. Moves this version does not know yet are left out. */
export const readSignal = (signal: Signal | null | undefined) => ({
  crouching: signal?.id === CROUCH,
  doing:
    signal && isMove(signal.id) ? { id: signal.id, count: signal.count } : null,
})
