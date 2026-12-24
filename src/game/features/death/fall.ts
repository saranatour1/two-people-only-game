import { MathUtils } from 'three'

/**
 * How a body goes down, by itself and in its own time: the knees give in, it
 * hangs there for a moment, and then it tips over onto its side.
 */
const SWAYS_FOR_S = 0.35
const KNEES = { from: 0.25, to: 0.85 }
const TIPS = { from: 1.15, to: 1.75 }
/** It comes to rest a little after it hit the floor. */
const BOUNCE = { deep: 0.07, takes: 0.35 }

/** Seconds until everything has come to rest. */
export const FALL_S = TIPS.to + BOUNCE.takes
/** When the floor hears about it. */
export const LANDS_S = TIPS.to

/**
 * Where a body lies, in metres from where it stood: the head to the left, the
 * feet to the right, and the face a little to the front. `isFree` leaves a
 * quarter of a metre round each of these, which is what a body is thick.
 */
const LYING_BODY = [-0.68, -0.35, 0, 0.38].flatMap((along) =>
  [0, 0.19].map((ahead) => ({ along, ahead })),
)
const ROUND = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.57, -1.57]
/** How far they stagger if there is no room where they stand. */
const STAGGER_STEPS_M = [0, 0.15, 0.3, 0.45, 0.6]
const WAYS = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4)

type Stand = { x: number; z: number; turn: number }

/**
 * Where to stand and which way to face for the fall, so that nobody ends up with
 * their head in the bathtub. As they are if there is no room at all.
 */
export function roomToFall(
  { x, z, turn }: Stand,
  isFree: (x: number, z: number) => boolean,
): Stand {
  const fits = (at: Stand) => {
    const [sin, cos] = [Math.sin(at.turn), Math.cos(at.turn)]
    return LYING_BODY.every(({ along, ahead }) =>
      isFree(
        at.x + cos * along + sin * ahead,
        at.z - sin * along + cos * ahead,
      ),
    )
  }
  for (const step of STAGGER_STEPS_M)
    for (const by of ROUND)
      for (const way of step ? WAYS : [0]) {
        const at = {
          x: x + Math.sin(way) * step,
          z: z + Math.cos(way) * step,
          turn: turn + by,
        }
        if (fits(at)) return at
      }
  return { x, z, turn }
}

export type Fall = {
  /** From 0 for standing to 1 for on both knees. */
  knees: number
  /** From 0 for upright to 1 for on its side. */
  tip: number
  /** How far the top half hangs forward meanwhile, in radians. */
  hangs: number
}

/** The body `since` seconds after its legs gave in. */
export function fallAt(since: number): Fall {
  const knees = MathUtils.smoothstep(since, KNEES.from, KNEES.to)
  // Slowly at first, as anything tall does.
  const falling = MathUtils.clamp(
    (since - TIPS.from) / (TIPS.to - TIPS.from),
    0,
    1,
  )
  const after = MathUtils.clamp((since - TIPS.to) / BOUNCE.takes, 0, 1)
  const bounces = falling === 1 ? Math.sin(after * Math.PI) * BOUNCE.deep : 0
  const reels = MathUtils.clamp(since / SWAYS_FOR_S, 0, 1)
  return {
    knees,
    tip: falling ** 2.2 - bounces,
    hangs: (0.12 * reels + 0.3 * knees) * (1 - falling),
  }
}

/** The way back up takes the same steps the other way round, and longer. */
const UP_S = 2.4
export const riseAt = (since: number): Fall => {
  const share = MathUtils.clamp(since / UP_S, 0, 1)
  return {
    tip: 1 - MathUtils.smoothstep(share, 0, 0.55),
    knees: 1 - MathUtils.smoothstep(share, 0.6, 1),
    hangs: 0.25 * Math.sin(share * Math.PI),
  }
}
export const isUp = (since: number) => since >= UP_S
