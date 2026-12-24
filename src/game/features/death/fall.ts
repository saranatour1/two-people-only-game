import { MathUtils } from 'three'

const SWAYS_FOR_S = 0.35
const KNEES = { from: 0.25, to: 0.85 }
const TIPS = { from: 1.15, to: 1.75 }
const BOUNCE = { deep: 0.07, takes: 0.35 }

export const FALL_S = TIPS.to + BOUNCE.takes
export const LANDS_S = TIPS.to

const LYING_BODY = [-0.68, -0.35, 0, 0.38].flatMap((along) =>
  [0, 0.19].map((ahead) => ({ along, ahead })),
)
const ROUND = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.57, -1.57]
const STAGGER_STEPS_M = [0, 0.15, 0.3, 0.45, 0.6]
const WAYS = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4)

type Stand = { x: number; z: number; turn: number }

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
  knees: number
  tip: number
  hangs: number
}

export function fallAt(since: number): Fall {
  const knees = MathUtils.smoothstep(since, KNEES.from, KNEES.to)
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
