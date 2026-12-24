/**
 * The ball on the calendar: it rolls over the paper, falls into the dimples and
 * can be picked up and thrown. All lengths are in pixels of the paper, all times
 * in seconds, and `z` is how high it is above the paper.
 */

export const RADIUS = 18
/** Of a dimple. */
const DIMPLE_RADIUS = 21
const DEPTH = 3.2
const GRAVITY = 7850
const BOUNCE = 0.58
/** How much of its speed along the paper is left after a bounce. */
const SPEED_KEPT_IN_BOUNCE = 0.72
/** Slower than this it does not bounce again. */
const BOUNCES_FROM_SPEED = 95
const WALL = 0.5
/** How high a hand holds it. */
const CARRIED_HEIGHT = 104
/** A rolling ball puts part of the slope into turning. */
const ROLLING_SHARE_OF_SLOPE = 5 / 7
const WELL =
  (ROLLING_SHARE_OF_SLOPE * GRAVITY * 2 * DEPTH) /
  (DIMPLE_RADIUS * DIMPLE_RADIUS)
const WELL_DRAG = 9
/** The paper sinks a little towards the dimples, so that it always ends in one. */
const PULL_TO_DIMPLES = 700
const RESIST = 420
const DRAG = 1.2
const FASTEST = 3200
const EDGE = 0.5 * WELL * DIMPLE_RADIUS * DIMPLE_RADIUS
/** From where you look at it, which makes it bigger in the hand. */
const EYE_HEIGHT = 440
const MARGIN = Math.ceil((RADIUS * EYE_HEIGHT) / (EYE_HEIGHT - CARRIED_HEIGHT))
/** How long it looks for its way to a day before it takes any other. */
const GIVES_UP_ON_DAY_AFTER_S = 2.5
const STEP = 1 / 120

/** A day on the paper: the middle of its dimple, and its edges. */
export type Cell = {
  day: string
  x: number
  y: number
  left: number
  top: number
  right: number
  bottom: number
}

const clamp = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value))
const STRAIGHT = [1, 0, 0, 0, 1, 0, 0, 0, 1]

export type Ball = ReturnType<typeof createBall>

export function createBall(
  { width, height }: { width: number; height: number },
  cells: ReadonlyArray<Cell>,
  day: string,
  onDay: (day: string) => void,
) {
  const at = { x: 0, y: 0, z: 0 }
  const speed = { x: 0, y: 0, z: 0 }
  const spin = { x: 0, y: 0 }
  const hand = { x: 0, y: 0 }
  let state: 'rests' | 'rolls' | 'flies' | 'held' = 'rests'
  let turned = STRAIGHT
  /** The cell it is on its way to, or -1. */
  let target = -1
  let searching = 0
  let caught = 0
  let current = -1
  let left = 0

  const rest = (index: number) => {
    current = Math.max(0, index)
    const { x, y } = cells[current]
    Object.assign(at, { x, y, z: 0 })
    Object.assign(speed, { x: 0, y: 0, z: 0 })
    Object.assign(spin, { x: 0, y: 0 })
    state = 'rests'
    target = -1
  }
  const indexOf = (one: string) => cells.findIndex((cell) => cell.day === one)
  rest(indexOf(day))

  const settleOn = (index: number) => {
    if (index === current) return
    current = index
    onDay(cells[index].day)
  }

  const nearest = () => {
    let index = 0
    let best = Infinity
    cells.forEach((cell, one) => {
      const distance = Math.hypot(cell.x - at.x, cell.y - at.y)
      if (distance >= best) return
      best = distance
      index = one
    })
    return {
      index,
      dx: cells[index].x - at.x,
      dy: cells[index].y - at.y,
      distance: best,
    }
  }

  /** Turns it around an axis that lies in the paper. */
  const turn = (ax: number, ay: number) => {
    const angle = Math.hypot(ax, ay)
    if (angle < 1e-7) return
    const x = ax / angle
    const y = ay / angle
    const c = Math.cos(angle)
    const s = Math.sin(angle)
    const t = 1 - c
    const by = [
      ...[t * x * x + c, t * x * y, s * y],
      ...[t * x * y, t * y * y + c, -s * x],
      ...[-s * y, s * x, c],
    ]
    const before = turned
    turned = STRAIGHT.map((_, index) => {
      const row = index - (index % 3)
      const column = index % 3
      return (
        by[row] * before[column] +
        by[row + 1] * before[3 + column] +
        by[row + 2] * before[6 + column]
      )
    })
  }

  const move = (h: number) => {
    at.x += speed.x * h
    at.y += speed.y * h
  }
  /** Without slipping. */
  const rollAlong = () => {
    spin.x = -speed.y / RADIUS
    spin.y = speed.x / RADIUS
  }

  function follow(h: number) {
    speed.x += (6400 * (hand.x - at.x) - 160 * speed.x) * h
    speed.y += (6400 * (hand.y - at.y) - 160 * speed.y) * h
    speed.z += (620 * (CARRIED_HEIGHT - at.z) - 50 * speed.z) * h
    move(h)
    at.z = Math.max(0, at.z + speed.z * h)
    const fades = Math.exp(-14 * h)
    spin.x *= fades
    spin.y *= fades
  }

  function fly(h: number) {
    speed.z -= GRAVITY * h
    move(h)
    at.z += speed.z * h
    if (at.z > 0) return
    at.z = 0
    const up = -speed.z * BOUNCE
    speed.x *= SPEED_KEPT_IN_BOUNCE
    speed.y *= SPEED_KEPT_IN_BOUNCE
    speed.z = up > BOUNCES_FROM_SPEED ? up : 0
    if (up <= BOUNCES_FROM_SPEED) state = 'rolls'
    rollAlong()
    const under = cells.findIndex(
      (cell) =>
        at.x >= cell.left &&
        at.x < cell.right &&
        at.y >= cell.top &&
        at.y < cell.bottom,
    )
    if (under >= 0 && target < 0) settleOn(under)
  }

  function roll(h: number) {
    const near = nearest()
    let ax = 0
    let ay = 0
    let drag = DRAG
    let isFlat = false
    const goal = target < 0 ? null : cells[target]
    const far = goal ? Math.hypot(goal.x - at.x, goal.y - at.y) : 0
    if (goal && far > DIMPLE_RADIUS * 0.85) {
      const want = Math.min(540, Math.sqrt(2 * 720 * far))
      ax = 13 * ((want * (goal.x - at.x)) / far - speed.x)
      ay = 13 * ((want * (goal.y - at.y)) / far - speed.y)
      const push = Math.hypot(ax, ay)
      if (push > 3400) {
        ax *= 3400 / push
        ay *= 3400 / push
      }
      drag = 0
      searching += h
      if (searching > GIVES_UP_ON_DAY_AFTER_S) target = -1
    } else if (near.distance < DIMPLE_RADIUS) {
      ax = WELL * near.dx
      ay = WELL * near.dy
      drag = goal ? 13 : WELL_DRAG
    } else {
      ax = (PULL_TO_DIMPLES * near.dx) / near.distance
      ay = (PULL_TO_DIMPLES * near.dy) / near.distance
      isFlat = true
    }
    const pace = Math.hypot(speed.x, speed.y)
    if (isFlat && pace > 1) {
      ax -= (RESIST * speed.x) / pace
      ay -= (RESIST * speed.y) / pace
    }
    speed.x += (ax - drag * speed.x) * h
    speed.y += (ay - drag * speed.y) * h
    move(h)
    rollAlong()

    // Too slow to get out of the dimple again.
    const energy =
      0.5 * (speed.x ** 2 + speed.y ** 2) + 0.5 * WELL * near.distance ** 2
    if (near.distance >= DIMPLE_RADIUS || energy >= 0.45 * EDGE) {
      caught = 0
      return
    }
    caught += h
    if (caught <= 0.06) return
    if (target === near.index) target = -1
    if (target >= 0) return
    settleOn(near.index)
    if (near.distance < 0.35 && pace < 3) rest(near.index)
  }

  /** The edges of the paper. A hand cannot push it through them either. */
  function stayOn(axis: 'x' | 'y', size: number) {
    const kept = clamp(at[axis], RADIUS, size - RADIUS)
    if (kept === at[axis]) return
    const back = Math.sign(kept - at[axis])
    at[axis] = kept
    speed[axis] = state === 'held' ? 0 : back * Math.abs(speed[axis]) * WALL
  }

  function step(h: number) {
    if (state === 'rests') return
    if (state === 'held') follow(h)
    else if (state === 'flies') fly(h)
    else roll(h)
    stayOn('x', width)
    stayOn('y', height)
    const pace = Math.hypot(speed.x, speed.y)
    if (pace > FASTEST) {
      speed.x *= FASTEST / pace
      speed.y *= FASTEST / pace
    }
    speed.z = clamp(speed.z, -4000, 4000)
    at.z = clamp(at.z, 0, 400)
    turn(spin.x * h, spin.y * h)
  }

  const reach = (x: number, y: number) => {
    hand.x = clamp(x, MARGIN, width - MARGIN)
    hand.y = clamp(y, MARGIN, height - MARGIN)
  }

  return {
    /** Lets time pass, in even steps whatever the screen does. */
    pass(seconds: number) {
      left += clamp(seconds, 0, 1 / 30)
      for (; left >= STEP; left -= STEP) step(STEP)
    },
    /** Where it is now, a little ahead of the last step. */
    look() {
      const ahead = state === 'rests' ? 0 : left
      const falls = speed.z * ahead - 0.5 * GRAVITY * ahead * ahead
      const z = Math.max(0, state === 'flies' ? at.z + falls : at.z)
      return {
        x: clamp(at.x + speed.x * ahead, RADIUS, width - RADIUS),
        y: clamp(at.y + speed.y * ahead, RADIUS, height - RADIUS),
        z,
        scale: EYE_HEIGHT / (EYE_HEIGHT - z),
        turned,
      }
    },
    get rests() {
      return state === 'rests'
    },
    get held() {
      return state === 'held'
    },
    /** Rolls it to a day. */
    send(one: string) {
      const index = indexOf(one)
      if (index < 0 || state === 'held') return
      if (state === 'rests' && current === index) return
      target = index
      searching = 0
      caught = 0
      // In the air it lands first.
      if (state === 'rests') state = 'rolls'
    },
    /** Puts it there without any way in between. */
    put(one: string) {
      const index = indexOf(one)
      if (index < 0) return
      settleOn(index)
      rest(index)
    },
    grab() {
      state = 'held'
      target = -1
      caught = 0
      reach(at.x, at.y)
      return { x: at.x, y: at.y }
    },
    reach,
    /** Lets go of it, with the speed of the hand. */
    drop(x: number, y: number) {
      if (state !== 'held') return
      state = 'flies'
      if (Math.hypot(x, y) > 30) Object.assign(speed, { x, y })
    },
    /** Lets go of it above the closest day, for whoever wants less motion. */
    lay() {
      const { index } = nearest()
      settleOn(index)
      rest(index)
    },
  }
}
