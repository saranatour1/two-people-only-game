export type Foot = { ahead: number; up: number; pitch: number }

const FOOT_ON_GROUND_M = 0.5
const MAX_SHARE_ON_GROUND = 0.4
const FOOT_LIFT_M = 0.21
const SWING_AFTER_PUSH = 0.45

export const standsFor = (metres: number) =>
  Math.min(MAX_SHARE_ON_GROUND, FOOT_ON_GROUND_M / metres)

const around = (phase: number) => phase - Math.floor(phase)

export function footAt(phase: number, metres: number): Foot {
  const at = around(phase)
  const stands = standsFor(metres)
  const half = (stands * metres) / 2
  if (at < stands) return { ahead: half - at * metres, up: 0, pitch: 0 }
  const way = (at - stands) / (1 - stands)
  const push = -metres * (1 - stands) * SWING_AFTER_PUSH
  const [two, three] = [way * way, way * way * way]
  const ahead =
    (2 * three - 3 * two + 1) * -half +
    (three - 2 * two + way) * push +
    (3 * two - 2 * three) * half +
    (three - two) * push
  return {
    ahead,
    up: FOOT_LIFT_M * Math.sin(Math.PI * way ** 0.75),
    pitch:
      1.05 * Math.sin(Math.PI * Math.min(1, way / 0.7)) ** 2 -
      0.35 * Math.sin(Math.PI * Math.max(0, (way - 0.6) / 0.4)) ** 2,
  }
}

export function bodyAt(phase: number, metres: number) {
  const over = Math.PI * 2 * (phase - standsFor(metres) / 2)
  return { bounce: -Math.cos(over * 2), side: Math.cos(over) }
}

export type Wobble = { lean: number; pace: number }
const STIFF = 15
const DAMPED = 0.42
export function wobble(state: Wobble, push: number, seconds: number) {
  state.pace += push
  const parts = Math.ceil(seconds / 0.01)
  for (let i = 0; i < parts; i++) {
    const time = seconds / parts
    state.pace -=
      (STIFF ** 2 * state.lean + 2 * DAMPED * STIFF * state.pace) * time
    state.lean += state.pace * time
  }
}
