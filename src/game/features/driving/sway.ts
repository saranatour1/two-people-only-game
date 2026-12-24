/**
 * How a body leans on its springs. The angles are in radians: `roll` lifts the
 * left side, `pitch` pushes the nose down. `heave` is in metres.
 */
export type Sway = {
  roll: number
  pitch: number
  heave: number
  /** How quickly the two angles change. */
  rolling: number
  pitching: number
  /** The last frame, to know what changed since. */
  before: { speed: number; turn: number } | null
}

export const newSway = (): Sway => ({
  roll: 0,
  pitch: 0,
  heave: 0,
  rolling: 0,
  pitching: 0,
  before: null,
})

/** Soft old springs: how quickly they swing, and how soon that is over. */
const SPRING_STIFFNESS = 9
const DAMPED = 0.5
/** Radians for every metre per second, each second, that pushes at it. */
const LEAN_PER_PUSH = 0.014
const DIPS = 0.006
/** The most that gets through to the body: a wall stops a car much harder. */
const MAX_PUSH = 9
/** Finer steps than a slow computer draws, or the springs would run away. */
const MAX_STEP_S = 1 / 60
/** How far cobbles lift it, in metres, and how close together they come. */
const BUMPS = { high: 0.007, close: [2.3, 3.9] } as const

const limited = (value: number, most: number) =>
  Math.min(most, Math.max(-most, value))

/** One frame of a body. Changes `sway`. */
export function rock(
  sway: Sway,
  { speed, turn }: { speed: number; turn: number },
  /** How uneven the ground is, from 0 to 1, and how far the car has come. */
  ground: { rough: number; metres: number },
  seconds: number,
) {
  const before = sway.before ?? { speed, turn }
  sway.before = { speed, turn }
  if (seconds <= 0) return
  const turned = Math.atan2(
    Math.sin(turn - before.turn),
    Math.cos(turn - before.turn),
  )
  // Turning left pushes it over to the right, and braking on its nose.
  const aside = limited((speed * turned) / seconds, MAX_PUSH)
  const ahead = limited((speed - before.speed) / seconds, MAX_PUSH)
  const steps = Math.ceil(seconds / MAX_STEP_S)
  const time = seconds / steps
  const pull = (at: number, goal: number, quick: number) =>
    (SPRING_STIFFNESS ** 2 * (goal - at) -
      2 * DAMPED * SPRING_STIFFNESS * quick) *
    time
  for (let i = 0; i < steps; i++) {
    sway.rolling += pull(sway.roll, aside * LEAN_PER_PUSH, sway.rolling)
    sway.pitching += pull(sway.pitch, -ahead * DIPS, sway.pitching)
    sway.roll += sway.rolling * time
    sway.pitch += sway.pitching * time
  }
  const [slow, quick] = BUMPS.close
  sway.heave =
    BUMPS.high *
    ground.rough *
    Math.min(1, Math.abs(speed) / 4) *
    (Math.sin(ground.metres * slow) + Math.sin(ground.metres * quick) * 0.6)
}

/** The middle of the leaning, as high as the axles. */
const PIVOT_HEIGHT_M = 0.33

/** Where a point of the body goes, as [left, up, ahead] of the car. */
export function swayed(
  { roll, pitch, heave }: Pick<Sway, 'roll' | 'pitch' | 'heave'>,
  [left, up, ahead]: readonly [number, number, number],
): [number, number, number] {
  const high = up - PIVOT_HEIGHT_M
  // The same order as three does it for 'YXZ': roll first, and then pitch.
  const x = left * Math.cos(roll) - high * Math.sin(roll)
  const y = left * Math.sin(roll) + high * Math.cos(roll)
  return [
    x,
    y * Math.cos(pitch) - ahead * Math.sin(pitch) + PIVOT_HEIGHT_M + heave,
    y * Math.sin(pitch) + ahead * Math.cos(pitch),
  ]
}
