export type Point = readonly [x: number, z: number]

export const GRID = { x: -670, z: -365, cells: 410, metres: 2 }
const SMOOTHED_TIMES = 14
const AROUND = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
] as const

export type Costs = Uint8Array

export function cellAt([x, z]: Point, cells = GRID.cells): number | null {
  const column = Math.round((x - GRID.x) / GRID.metres)
  const row = Math.round((z - GRID.z) / GRID.metres)
  return column < 0 || row < 0 || column >= cells || row >= cells
    ? null
    : row * cells + column
}

const smooth = (line: Array<Point>): Array<Point> =>
  line.map((point, index) => {
    if (index === 0 || index === line.length - 1) return point
    const [before, after] = [line[index - 1], line[index + 1]]
    return [
      (before[0] + 2 * point[0] + after[0]) / 4,
      (before[1] + 2 * point[1] + after[1]) / 4,
    ]
  })

export function waysFrom(costs: Costs, start: Point, cells = GRID.cells) {
  const from = cellAt(start, cells)
  if (from === null) return () => null
  const cost = new Float32Array(costs.length).fill(Infinity)
  const cameFrom = new Int32Array(costs.length).fill(-1)
  const waiting: Array<Array<number> | undefined> = [[from]]
  cost[from] = 0
  for (let reached = 0; reached < waiting.length; reached++)
    for (const cell of waiting[reached] ?? []) {
      if (Math.floor(cost[cell]) < reached) continue
      const column = cell % cells
      for (const [right, down] of AROUND) {
        const next = cell + down * cells + right
        if (next < 0 || next >= costs.length) continue
        if (column + right < 0 || column + right >= cells) continue
        const total = cost[cell] + Math.hypot(right, down) * costs[next]
        if (total >= cost[next] - 1e-4) continue
        cost[next] = total
        cameFrom[next] = cell
        ;(waiting[Math.floor(total)] ??= []).push(next)
      }
    }
  return (end: Point): Array<Point> | null => {
    const to = cellAt(end, cells)
    if (to === null) return null
    let line: Array<Point> = []
    for (let cell = to; cell >= 0; cell = cameFrom[cell])
      line.push([
        GRID.x + (cell % cells) * GRID.metres,
        GRID.z + Math.floor(cell / cells) * GRID.metres,
      ])
    line.reverse()
    for (let time = 0; time < SMOOTHED_TIMES; time++) line = smooth(line)
    return line
  }
}

export function along(line: ReadonlyArray<Point>, share: number): Point {
  const lengths = line
    .slice(1)
    .map(([x, z], index) => Math.hypot(x - line[index][0], z - line[index][1]))
  let left = share * lengths.reduce((sum, length) => sum + length, 0)
  for (const [index, length] of lengths.entries()) {
    if (left <= length && length > 0) {
      const [from, to] = [line[index], line[index + 1]]
      const part = left / length
      return [
        from[0] + (to[0] - from[0]) * part,
        from[1] + (to[1] - from[1]) * part,
      ]
    }
    left -= length
  }
  return line[line.length - 1]
}
