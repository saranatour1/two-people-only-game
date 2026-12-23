import { BufferAttribute, BufferGeometry } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { Builder, tint } from './builder'
import type { Tint, Vec } from './builder'

/** Height of the outline over the length of the car, from nose to tail. */
const TOP: ReadonlyArray<readonly [number, number]> = [
  [2.12, 0.6],
  [2.08, 0.72],
  [1.9, 0.82],
  [1.5, 0.9],
  [1.08, 0.96],
  [0.75, 1.15],
  [0.4, 1.34],
  [0.12, 1.43],
  [-0.35, 1.475],
  [-0.9, 1.46],
  [-1.35, 1.4],
  [-1.6, 1.26],
  [-1.85, 1.04],
  [-1.98, 0.94],
  [-2.08, 0.82],
  [-2.1, 0.6],
]
/** Half the width, narrower at both ends. */
export const wide = (z: number) =>
  0.875 -
  0.16 * Math.max(0, (z - 1.2) / 0.92) ** 2.4 -
  0.1 * Math.max(0, (-z - 1.3) / 0.8) ** 2.4

const WHITE = tint('#ffffff')
const GLASS = tint('#12171b')
const BLACK = tint('#141517')

/**
 * One smooth skin over cross-sections from nose to tail. Each runs from the
 * bottom to the middle of the top, on one side: the other is its mirror image.
 * Where `paintOf` says null, the skin stays open.
 */
export function bent(
  sections: ReadonlyArray<ReadonlyArray<Vec>>,
  paintOf: (station: number, row: number) => Tint | null,
) {
  const rows = sections[0].length
  // Smooth like steel: every corner takes the average of the faces around it.
  const smooth = sections.map((section) => section.map(() => [0, 0, 0]))
  const quads: Array<{ corners: Array<[number, number]>; paint: Tint }> = []
  for (let i = 0; i + 1 < sections.length; i++)
    for (let j = 0; j + 1 < rows; j++) {
      const [a, b, c] = [sections[i][j], sections[i + 1][j], sections[i][j + 1]]
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
      const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
      const n = [
        u[1] * v[2] - u[2] * v[1],
        u[2] * v[0] - u[0] * v[2],
        u[0] * v[1] - u[1] * v[0],
      ]
      const corners: Array<[number, number]> = [
        [i, j],
        [i + 1, j],
        [i + 1, j + 1],
        [i, j + 1],
      ]
      for (const [s, r] of corners)
        for (let k = 0; k < 3; k++) smooth[s][r][k] += n[k]
      const paint = paintOf(i, j)
      if (paint) quads.push({ corners, paint })
    }
  const position: Array<number> = []
  const normal: Array<number> = []
  const color: Array<number> = []
  const index: Array<number> = []
  for (const side of [1, -1])
    for (const { corners, paint } of quads) {
      const first = position.length / 3
      for (const [s, r] of corners) {
        const [x, y, z] = sections[s][r]
        const [nx, ny, nz] = smooth[s][r]
        const flat = r === rows - 1 ? 0 : nx
        const length = Math.hypot(flat, ny, nz) || 1
        position.push(x * side, y, z)
        normal.push((flat / length) * side, ny / length, nz / length)
        color.push(...paint)
      }
      if (side > 0)
        index.push(first, first + 1, first + 2, first, first + 2, first + 3)
      else index.push(first, first + 2, first + 1, first, first + 3, first + 2)
    }
  const geometry = new BufferGeometry()
  const put = (name: string, values: Array<number>, size: number) =>
    geometry.setAttribute(
      name,
      new BufferAttribute(new Float32Array(values), size),
    )
  put('position', position, 3)
  put('normal', normal, 3)
  put('uv', new Array((position.length / 3) * 2).fill(0), 2)
  put('color', color, 3)
  geometry.setIndex(index)
  return geometry
}

/**
 * An ordinary hatchback, bent out of one skin like pressed steel. The paint is
 * white and gets tinted per car.
 */
function skin(detail: boolean) {
  const stations = TOP.flatMap(([z, y], index) => {
    // Enough to know a car from far above.
    if (!detail)
      return [0, 4, 7, 10, 12, 15].includes(index) ? [[z, y] as const] : []
    const next = TOP[index + 1]
    return next
      ? [
          [z, y] as const,
          [
            (z + next[0]) / 2,
            (y + next[1]) / 2 + (index > 3 && index < 12 ? 0.008 : 0.004),
          ] as const,
        ]
      : [[z, y] as const]
  })
  const sections = stations.map(([z, top]) => {
    const w = wide(z)
    const belt = Math.min(top - 0.02, 0.93 + Math.max(0, -z) * 0.02)
    const cabin = top - belt
    const lean = w - 0.07 - cabin * 0.42
    const low = z > 1.95 || z < -1.95 ? 0.25 : 0.19
    return [
      [w - 0.1, low],
      [w - 0.02, low + 0.1],
      [w, 0.52],
      [w - 0.012, 0.7],
      [w - 0.05, belt - 0.03],
      [w - 0.075, belt],
      [lean + 0.03, top - Math.min(0.07, cabin * 0.3)],
      [lean - 0.06, top - Math.min(0.02, cabin * 0.1)],
      [lean * 0.5, top + 0.012],
      [0, top + 0.02],
    ]
      .filter((_, row) => detail || [1, 3, 5, 6, 9].includes(row))
      .map(([x, y]): Vec => [x, y, z])
  })
  const paintOf = (station: number, row: number): Tint => {
    const z = (stations[station][0] + stations[station + 1][0]) / 2
    if (!detail) {
      const glass =
        row === 2
          ? z < 0.7 && z > -1.5
          : row === 3 && (z > 0.1 ? z < 1 : z < -1.4 && z > -1.8)
      return glass ? GLASS : WHITE
    }
    const side = row === 5
    const pillar = Math.abs(z + 0.42) < 0.07
    if (row === 0) return BLACK
    if (side && z < 0.66 && z > -1.52 && !pillar) return GLASS
    if (row >= 7 && z < 1.05 && z > 0.16) return GLASS
    if (row >= 7 && z < -1.38 && z > -1.86) return GLASS
    return WHITE
  }
  return bent(sections, paintOf)
}

export function carShape(detail: boolean) {
  const extra = new Builder()
  const sides = detail ? 18 : 6
  const rim = Array.from({ length: sides }, (_, step) => {
    const angle = (step / sides) * Math.PI * 2
    return [Math.cos(angle), Math.sin(angle)] as const
  })
  const disc = (x: number, z: number, radius: number, paint: Tint) => {
    const corners = rim.map(([a, b]): Vec => [
      x,
      0.33 + b * radius,
      z + a * radius,
    ])
    extra.face(x > 0 ? corners.reverse() : corners, paint)
  }
  extra.box([0, 0.2, 0], [1.5, 0.12, 4], 0, BLACK)
  for (const side of [-1, 1]) {
    for (const z of [1.32, -1.28]) {
      const face = side * (wide(z) + 0.006)
      // The dark arch, the tyre and the rim, one in front of the other.
      disc(face, z, 0.375, BLACK)
      if (!detail) continue
      disc(face + side * 0.012, z, 0.32, tint('#232426'))
      disc(face + side * 0.02, z, 0.215, tint('#8f9498'))
      for (let spoke = 0; spoke < 5; spoke++) {
        const angle = (spoke / 5) * Math.PI * 2 + 0.3
        const at = (radius: number, turn: number): Vec => [
          face + side * 0.024,
          0.33 + Math.sin(angle + turn) * radius,
          z + Math.cos(angle + turn) * radius,
        ]
        const gap = [at(0.07, 0), at(0.19, -0.36), at(0.19, 0.36)]
        extra.face(side > 0 ? gap.reverse() : gap, tint('#1b1d1f'))
      }
      const tyre = rim.map(([a, b]) => [0.33 + b * 0.32, z + a * 0.32] as const)
      tyre.forEach(([y, at], step) => {
        const [nextY, nextAt] = tyre[(step + 1) % sides]
        extra.face(
          [
            [side * 0.86 + 0.1, y, at],
            [side * 0.74 - 0.1, y, at],
            [side * 0.74 - 0.1, nextY, nextAt],
            [side * 0.86 + 0.1, nextY, nextAt],
          ],
          BLACK,
        )
      })
    }
    if (!detail) continue
    extra.box([side * 0.92, 0.93, 0.62], [0.2, 0.13, 0.12], 0, WHITE)
    extra.box([side * 0.6, 0.6, 2.03], [0.34, 0.13, 0.14], 0, tint('#dfe6ea'))
    extra.box([side * 0.68, 0.78, -2.03], [0.2, 0.2, 0.12], 0, tint('#8c1512'))
    // The gap around the front door, and its handle.
    for (const z of [0.72, -0.42])
      extra.box(
        [side * 0.8655, 0.34, z],
        [0.012, 0.56, 0.012],
        0,
        tint('#0c0d0e'),
      )
    extra.box(
      [side * 0.872, 0.76, -0.25],
      [0.02, 0.025, 0.16],
      0,
      tint('#4a4d50'),
    )
  }
  if (detail) {
    extra.box([0, 0.42, 2.11], [0.9, 0.16, 0.03], 0, BLACK)
    for (const z of [2.135, -2.115])
      extra.box(
        [0, z > 0 ? 0.47 : 0.6, z],
        [0.5, 0.11, 0.015],
        0,
        tint('#e8e9e6'),
      )
  }
  const body = skin(detail)
  const rest = extra.geometry()
  // Both halves need the same kind of numbers before they can be one mesh.
  for (const name of ['normal', 'color']) {
    const from = rest.getAttribute(name)
    const values = new Float32Array(from.count * 3)
    for (let i = 0; i < from.count; i++)
      values.set([from.getX(i), from.getY(i), from.getZ(i)], i * 3)
    rest.setAttribute(name, new BufferAttribute(values, 3))
  }
  return mergeGeometries([body, rest])
}
