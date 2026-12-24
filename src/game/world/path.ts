import type { Block, Level } from './levels'

export type Point = { x: number; z: number }
type Floor = Pick<Level, 'bounds' | 'blocks'>

/** How far apart the places are that a path is made of, in metres. */
const GRID_STEP_M = 0.1
const DIAGONAL = Math.SQRT2
const AROUND = [-1, 0, 1]
  .flatMap((right) => [-1, 0, 1].map((down) => [right, down] as const))
  .filter(([right, down]) => right || down)

/** Whether a body this wide can stand here. */
export function isFree(
  { bounds, blocks }: Floor,
  { x, z }: Point,
  radius: number,
): boolean {
  const { minX, maxX, minZ, maxZ } = bounds
  if (x < minX + radius || x > maxX - radius) return false
  if (z < minZ + radius || z > maxZ - radius) return false
  return !blocks.some(
    (block: Block) =>
      Math.abs(x - block.x) < block.w / 2 + radius &&
      Math.abs(z - block.z) < block.d / 2 + radius,
  )
}

/** Whether it can walk straight from one place to the other. */
export function isClear(floor: Floor, from: Point, to: Point, radius: number) {
  const steps = Math.ceil(
    Math.hypot(to.x - from.x, to.z - from.z) / (GRID_STEP_M / 2),
  )
  for (let i = 0; i <= steps; i++) {
    const share = steps ? i / steps : 0
    const at = {
      x: from.x + (to.x - from.x) * share,
      z: from.z + (to.z - from.z) * share,
    }
    if (!isFree(floor, at, radius)) return false
  }
  return true
}

/** The closest place to stand, for getting onto a seat or out of a corner. */
export function nearestFree(floor: Floor, to: Point, radius: number): Point {
  if (isFree(floor, to, radius)) return to
  for (let away = GRID_STEP_M / 2; away < 4; away += GRID_STEP_M / 2)
    for (let i = 0; i < 32; i++) {
      const turn = (i / 32) * Math.PI * 2
      const at = {
        x: to.x + Math.sin(turn) * away,
        z: to.z + Math.cos(turn) * away,
      }
      if (isFree(floor, at, radius)) return at
    }
  return to
}

/**
 * The way from one free place to another, round everything that is in between.
 * Leaves out the start and ends with the goal. Null when there is no way.
 */
export function findPath(
  floor: Floor,
  from: Point,
  to: Point,
  radius: number,
): Array<Point> | null {
  if (isClear(floor, from, to, radius)) return [to]
  const { minX, maxX, minZ, maxZ } = floor.bounds
  const columns = Math.round((maxX - minX) / GRID_STEP_M) + 1
  const rows = Math.round((maxZ - minZ) / GRID_STEP_M) + 1
  const placeOf = (cell: number): Point => ({
    x: minX + (cell % columns) * GRID_STEP_M,
    z: minZ + Math.floor(cell / columns) * GRID_STEP_M,
  })
  const free = new Map<number, boolean>()
  const isOpen = (cell: number) => {
    const known = free.get(cell)
    if (known !== undefined) return known
    const open = isFree(floor, placeOf(cell), radius)
    free.set(cell, open)
    return open
  }
  /** The nearest grid place that can be reached in a straight line. */
  const cellAt = (point: Point) => {
    const column = Math.round((point.x - minX) / GRID_STEP_M)
    const row = Math.round((point.z - minZ) / GRID_STEP_M)
    const near = [[0, 0] as const, ...AROUND].map(
      ([right, down]) => (row + down) * columns + column + right,
    )
    return near.find(
      (cell) => isOpen(cell) && isClear(floor, point, placeOf(cell), radius),
    )
  }
  const start = cellAt(from)
  const goal = cellAt(to)
  if (start === undefined || goal === undefined) return null

  const left = (cell: number) => {
    const at = placeOf(cell)
    const end = placeOf(goal)
    return Math.hypot(end.x - at.x, end.z - at.z) / GRID_STEP_M
  }
  const walked = new Map([[start, 0]])
  const cameFrom = new Map<number, number>()
  const open = new Map([[start, left(start)]])
  const done = new Set<number>()
  while (open.size > 0) {
    let next = start
    let best = Infinity
    for (const [cell, length] of open)
      if (length < best) {
        best = length
        next = cell
      }
    if (next === goal) break
    open.delete(next)
    done.add(next)
    const column = next % columns
    for (const [right, down] of AROUND) {
      if (column + right < 0 || column + right >= columns) continue
      const cell = next + down * columns + right
      if (cell < 0 || cell >= columns * rows) continue
      if (done.has(cell) || !isOpen(cell)) continue
      // Not between two corners that touch.
      if (right && down && !(isOpen(next + right) && isOpen(cell - right)))
        continue
      const length = walked.get(next)! + (right && down ? DIAGONAL : 1)
      if (length >= (walked.get(cell) ?? Infinity)) continue
      walked.set(cell, length)
      cameFrom.set(cell, next)
      open.set(cell, length + left(cell))
    }
  }
  if (!open.has(goal)) return null

  const way = [to]
  let back: number | undefined = goal
  while (back !== undefined) {
    way.unshift(placeOf(back))
    back = cameFrom.get(back)
  }
  // Straight lines instead of steps along the grid.
  const path: Array<Point> = []
  let at = from
  for (let i = 0; i < way.length;) {
    let furthest = i
    for (let j = way.length - 1; j > i; j--)
      if (isClear(floor, at, way[j], radius)) {
        furthest = j
        break
      }
    at = way[furthest]
    path.push(at)
    i = furthest + 1
  }
  return path
}
