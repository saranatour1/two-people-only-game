export type Sway = {
  roll: number
  pitch: number
  heave: number
  rolling: number
  pitching: number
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

const SPRING_STIFFNESS = 9
const DAMPED = 0.5
const LEAN_PER_PUSH = 0.014
const DIPS = 0.006
const MAX_PUSH = 9
const MAX_STEP_S = 1 / 60
const BUMPS = { high: 0.007, close: [2.3, 3.9] } as const

const limited = (value: number, most: number) =>
  Math.min(most, Math.max(-most, value))

export function rock(
  sway: Sway,
  { speed, turn }: { speed: number; turn: number },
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

const PIVOT_HEIGHT_M = 0.33

export function swayed(
  { roll, pitch, heave }: Pick<Sway, 'roll' | 'pitch' | 'heave'>,
  [left, up, ahead]: readonly [number, number, number],
): [number, number, number] {
  const high = up - PIVOT_HEIGHT_M
  const x = left * Math.cos(roll) - high * Math.sin(roll)
  const y = left * Math.sin(roll) + high * Math.cos(roll)
  return [
    x,
    y * Math.cos(pitch) - ahead * Math.sin(pitch) + PIVOT_HEIGHT_M + heave,
    y * Math.sin(pitch) + ahead * Math.cos(pitch),
  ]
}
