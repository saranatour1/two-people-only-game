/**
 * How a blob runs. The recorded people have long legs and knees; a blob is an
 * egg on two stumps. So it bounces from foot to foot, and its feet go round
 * below it. All of it follows from how far through a step it is, from 0, where
 * the left foot lands, to 1.
 */

/** Where a foot is next to its owner, in metres, and how far its toes point down. */
export type Foot = { ahead: number; up: number; pitch: number }

/** How far a foot stays on the ground while the body passes over it, in metres. */
const FOOT_ON_GROUND_M = 0.5
/** The most of a round that one foot can spend there. */
const MAX_SHARE_ON_GROUND = 0.4
/** How high a foot comes behind the body. */
const FOOT_LIFT_M = 0.21
/** How much a foot still swings on the way it went after it leaves the ground. */
const SWING_AFTER_PUSH = 0.45

/** The part of a round that a foot stands still on the ground. */
export const standsFor = (metres: number) =>
  Math.min(MAX_SHARE_ON_GROUND, FOOT_ON_GROUND_M / metres)

const around = (phase: number) => phase - Math.floor(phase)

/** One foot, when a round takes you `metres` far. */
export function footAt(phase: number, metres: number): Foot {
  const at = around(phase)
  const stands = standsFor(metres)
  const half = (stands * metres) / 2
  // As fast as the ground, so that it does not slip.
  if (at < stands) return { ahead: half - at * metres, up: 0, pitch: 0 }
  const way = (at - stands) / (1 - stands)
  // From behind to the front, leaving and landing the way the ground goes.
  const push = -metres * (1 - stands) * SWING_AFTER_PUSH
  const [two, three] = [way * way, way * way * way]
  const ahead =
    (2 * three - 3 * two + 1) * -half +
    (three - 2 * two + way) * push +
    (3 * two - 2 * three) * half +
    (three - two) * push
  return {
    ahead,
    // Up quickly behind, and low to the front.
    up: FOOT_LIFT_M * Math.sin(Math.PI * way ** 0.75),
    pitch:
      1.05 * Math.sin(Math.PI * Math.min(1, way / 0.7)) ** 2 -
      0.35 * Math.sin(Math.PI * Math.max(0, (way - 0.6) / 0.4)) ** 2,
  }
}

/**
 * The body on top. `bounce` is 1 between two steps and -1 when all of it is on
 * one foot, `side` is 1 over the left foot and -1 over the right one.
 */
export function bodyAt(phase: number, metres: number) {
  const over = Math.PI * 2 * (phase - standsFor(metres) / 2)
  return { bounce: -Math.cos(over * 2), side: Math.cos(over) }
}

/** Something soft that leans when it is pushed, and wobbles back. */
export type Wobble = { lean: number; pace: number }
const STIFF = 15
const DAMPED = 0.42
/** One frame, for a push in metres a second. */
export function wobble(state: Wobble, push: number, seconds: number) {
  state.pace += push
  // In small steps, or a slow computer would throw it over.
  const parts = Math.ceil(seconds / 0.01)
  for (let i = 0; i < parts; i++) {
    const time = seconds / parts
    state.pace -=
      (STIFF ** 2 * state.lean + 2 * DAMPED * STIFF * state.pace) * time
    state.lean += state.pace * time
  }
}
