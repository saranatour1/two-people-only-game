/** How the ball rolls from one hollow to the next. It knows no screen. */

/** Three rows of a rotation, which say how the ball is turned. */
export type Turned = ReadonlyArray<number>
export type Rolling = {
  x: number
  y: number
  vx: number
  vy: number
  turned: Turned
}
export type Point = { x: number; y: number }

/** Seconds in one step. */
export const STEP = 1 / 120
/** Pixels a second, and what it speeds up and brakes by. */
const TOP_SPEED = 1_500
const BRAKES = 4_200
const PUSH = 14_000
/** In the hollow it swings to and fro a little before it lies still. */
const HOLLOW = 520
const DRAG = 21

export const STRAIGHT: Turned = [1, 0, 0, 0, 1, 0, 0, 0, 1]

export const lieAt = ({ x, y }: Point): Rolling => ({
  x,
  y,
  vx: 0,
  vy: 0,
  turned: STRAIGHT,
})

/** Turned a little further, the way something round does on paper. */
function turn(m: Turned, dx: number, dy: number, radius: number): Turned {
  const far = Math.hypot(dx, dy)
  if (far < 1e-6) return m
  // The axis lies on the paper, across the way it goes.
  const [ux, uy] = [-dy / far, dx / far]
  const c = Math.cos(far / radius)
  const s = Math.sin(far / radius)
  const t = 1 - c
  const r = [
    [t * ux * ux + c, t * ux * uy, s * uy],
    [t * ux * uy, t * uy * uy + c, -s * ux],
    [-s * uy, s * ux, c],
  ]
  return r.flatMap(([a, b, d]) =>
    [0, 1, 2].map((i) => a * m[i] + b * m[3 + i] + d * m[6 + i]),
  )
}

/** One step closer. The same ball comes back once it lies still. */
export function roll(ball: Rolling, to: Point, radius: number): Rolling {
  const dx = to.x - ball.x
  const dy = to.y - ball.y
  const far = Math.hypot(dx, dy)
  if (far < 0.25 && Math.hypot(ball.vx, ball.vy) < 5)
    return far === 0 && ball.vx === 0 && ball.vy === 0
      ? ball
      : { ...lieAt(to), turned: ball.turned }
  let ax: number
  let ay: number
  if (far > radius * 1.3) {
    const want = Math.min(TOP_SPEED, Math.sqrt(2 * BRAKES * far)) / far
    ax = 30 * (want * dx - ball.vx)
    ay = 30 * (want * dy - ball.vy)
    const hard = Math.max(1, Math.hypot(ax, ay) / PUSH)
    ax /= hard
    ay /= hard
  } else {
    ax = HOLLOW * dx - DRAG * ball.vx
    ay = HOLLOW * dy - DRAG * ball.vy
  }
  const vx = ball.vx + ax * STEP
  const vy = ball.vy + ay * STEP
  return {
    x: ball.x + vx * STEP,
    y: ball.y + vy * STEP,
    vx,
    vy,
    turned: turn(ball.turned, vx * STEP, vy * STEP, radius),
  }
}

/** Where a spot on the ball is now. `z` is above zero while you can see it. */
export const spotOn = (
  m: Turned,
  [x, y, z]: readonly [number, number, number],
) => ({
  x: m[0] * x + m[1] * y + m[2] * z,
  y: m[3] * x + m[4] * y + m[5] * z,
  z: m[6] * x + m[7] * y + m[8] * z,
})
