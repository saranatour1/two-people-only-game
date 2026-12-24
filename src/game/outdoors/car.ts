import { BufferAttribute, BufferGeometry, MeshStandardMaterial } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { Builder, tint } from './builder'
import type { Tint, Vec } from './builder'
import { lying } from './hour'
import { underSnow } from './snow'

type Outline = ReadonlyArray<readonly [z: number, top: number]>
/** Height of the outline from nose to windscreen, the same for every car. */
const NOSE_OUTLINE: Outline = [
  [2.12, 0.64],
  [2.1, 0.73],
  [1.98, 0.81],
  [1.75, 0.865],
  [1.4, 0.915],
  [1.05, 0.96],
  [0.72, 1.17],
  [0.4, 1.35],
  [0.12, 1.435],
  [-0.35, 1.475],
]
/** The rest of the way to the tail. */
const TAIL_OUTLINES = {
  hatchback: [
    [-0.49, 1.475],
    [-0.9, 1.455],
    [-1.35, 1.39],
    [-1.6, 1.24],
    [-1.85, 1.02],
    [-2, 0.93],
    [-2.08, 0.88],
    [-2.1, 0.8],
  ],
  estate: [
    [-0.49, 1.478],
    [-0.9, 1.475],
    [-1.4, 1.455],
    [-1.74, 1.41],
    [-1.84, 1.33],
    [-2.02, 0.96],
    [-2.08, 0.9],
    [-2.1, 0.8],
  ],
} satisfies Record<string, Outline>
export type Kind = keyof typeof TAIL_OUTLINES
export const KINDS = Object.keys(TAIL_OUTLINES) as Array<Kind>

/** Half the width, narrower at both ends. */
export const wide = (z: number) =>
  0.875 -
  0.16 * Math.max(0, (z - 1.2) / 0.92) ** 2.4 -
  0.1 * Math.max(0, (-z - 1.3) / 0.8) ** 2.4

const WHITE = tint('#ffffff')
const GLASS = tint('#1b2329')
const BLACK = tint('#141517')
const RUBBER = tint('#232426')
const RIM = tint('#9aa0a4')
const LAMP = tint('#aebbc4')
const RED = tint('#9c1511')
const PLATE = tint('#e8e9e6')

/**
 * What a corner belongs to, as the fourth number of its colour. The shader
 * paints only steel in the colour of the car, and leaves glass free of snow.
 */
const PART = { steel: 1, loose: 0.75, glass: 0.5, plain: 0 }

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
 * An ordinary car, bent out of one skin like pressed steel. The paint is white
 * and gets tinted per car.
 */
function skin(kind: Kind, detail: boolean) {
  const outline: Outline = [...NOSE_OUTLINE, ...TAIL_OUTLINES[kind]]
  const kept = detail
    ? outline
    : outline.filter((_, index) => [0, 5, 8, 12, 14, 17].includes(index))
  const stations = kept.map(([z, top]) => ({ z, top, isShut: false }))
  // Both ends are shut by drawing the last section together in the middle.
  const ends = [stations[0], stations[stations.length - 1]].map((end) => ({
    ...end,
    isShut: true,
  }))
  const all = [ends[0], ...stations, ends[1]]
  const sections = all.map(({ z, top, isShut }) => {
    const w = wide(z)
    const belt = Math.min(top - 0.02, 0.93 + Math.max(0, -z) * 0.02)
    const cabin = top - belt
    const lean = w - 0.07 - cabin * 0.42
    const low = Math.abs(z) > 1.95 ? 0.24 : 0.19
    return [
      [w - 0.1, low],
      [w - 0.02, low + 0.1],
      [w, 0.5],
      [w - 0.012, Math.min(0.7, belt - 0.05)],
      [w - 0.05, belt - 0.03],
      [w - 0.075, belt],
      [lean + 0.03, top - Math.min(0.07, cabin * 0.3)],
      [lean - 0.06, top - Math.min(0.02, cabin * 0.1)],
      [lean * 0.5, top + 0.012],
      [0, top + 0.02],
    ]
      .filter((_, row) => detail || [1, 5, 7, 9].includes(row))
      .map(([x, y]): Vec => [isShut ? 0 : x, isShut ? Math.min(y, top) : y, z])
  })
  const isBack = kind === 'estate' ? [-2, -1.85] : [-1.86, -1.38]
  const paintOf = (station: number, row: number): Tint => {
    const z = (all[station].z + all[station + 1].z) / 2
    const [side, over] = detail ? [row === 5, row >= 7] : [row === 1, row === 2]
    if (detail && row === 0) return BLACK
    const pillar = detail && Math.abs(z + 0.42) < 0.08
    if (side && z < 0.66 && z > (kind === 'estate' ? -1.8 : -1.52) && !pillar)
      return GLASS
    if (over && z < 1.05 && z > 0.16) return GLASS
    if (over && z < isBack[1] && z > isBack[0]) return GLASS
    return WHITE
  }
  const geometry = bent(sections, paintOf)
  // The skin has only these three colours, so they say which part it is.
  const color = geometry.getAttribute('color')
  const parts = new Float32Array(color.count * 4)
  for (let i = 0; i < color.count; i++) {
    const red = color.getX(i)
    const part =
      red > 0.9 ? 'steel' : red === fround(GLASS[0]) ? 'glass' : 'plain'
    parts.set([red, color.getY(i), color.getZ(i), PART[part]], i * 4)
  }
  geometry.setAttribute('color', new BufferAttribute(parts, 4))
  return geometry
}
const { fround } = Math

function wheels(into: Builder, detail: boolean) {
  const sides = detail ? 16 : 5
  const ring = Array.from({ length: sides }, (_, step) => {
    const angle = ((step + 0.5) / sides) * Math.PI * 2
    return [Math.cos(angle), Math.sin(angle)] as const
  })
  for (const side of [-1, 1])
    for (const z of [1.32, -1.28]) {
      const face = side * (wide(z) + 0.006)
      const disc = (out: number, radius: number, paint: Tint) =>
        into.facing(
          [side, 0, 0],
          ring.map(([a, b]): Vec => [
            face + side * out,
            0.33 + b * radius,
            z + a * radius,
          ]),
          paint,
        )
      disc(0.012, 0.32, RUBBER)
      disc(0.02, 0.215, RIM)
      if (!detail) continue
      // The dark arch lies on the skin, and the tyre stands in it.
      into.facing(
        [side, 0, 0],
        ring.map(([a, b]): Vec => {
          const [y, along] = [Math.max(0.21, 0.33 + b * 0.385), z + a * 0.385]
          const tucked = Math.max(0, 0.29 - y) * 0.8
          return [side * (wide(along) + 0.006 - tucked), y, along]
        }),
        BLACK,
      )
      for (let spoke = 0; spoke < 5; spoke++) {
        const angle = (spoke / 5) * Math.PI * 2 + 0.3
        const at = (radius: number, turn: number): Vec => [
          face + side * 0.024,
          0.33 + Math.sin(angle + turn) * radius,
          z + Math.cos(angle + turn) * radius,
        ]
        const gap = [at(0.07, 0), at(0.19, -0.36), at(0.19, 0.36)]
        into.facing([side, 0, 0], gap, BLACK)
      }
      // The lower half of the tread. The rest is inside the arch.
      const [out, inner] = [face + side * 0.012, face - side * 0.2]
      ring.forEach(([a, b], step) => {
        const [nextA, nextB] = ring[(step + 1) % sides]
        if (b + nextB > 0.2) return
        const at = (x: number, across: number, up: number): Vec => [
          x,
          0.33 + up * 0.32,
          z + across * 0.32,
        ]
        into.facing(
          [0, b + nextB, a + nextA],
          [
            at(out, a, b),
            at(inner, a, b),
            at(inner, nextA, nextB),
            at(out, nextA, nextB),
          ],
          BLACK,
        )
      })
    }
}

/** Something flat on the nose (1) or the tail (-1), from `x` to `to`. */
function plate(
  into: Builder,
  end: number,
  [x, to]: readonly [number, number],
  [low, high]: readonly [number, number],
  paint: Tint,
  out = 0.004,
) {
  const z = end * ((end > 0 ? 2.12 : 2.1) + out)
  into.facing(
    [0, 0, end],
    [
      [x, low, z],
      [to, low, z],
      [to, high, z],
      [x, high, z],
    ],
    paint,
  )
}

/** The gaps of the doors, just off the skin: how far out, and how high. */
const DOOR_GAP_LINES = [
  [0.862, 0.32],
  [0.879, 0.5],
  [0.867, 0.7],
  [0.829, 0.9],
] as const

/** Lamps around the corners, plates, bumpers, handles and the gaps of doors. */
function fittings(into: Builder, detail: boolean) {
  for (const side of [-1, 1]) {
    for (const [end, near, far, low, high, paint] of [
      [1, 2.12, 1.98, 0.5, 0.63, LAMP],
      [-1, -2.1, -2, 0.6, 0.78, RED],
    ] as const) {
      const corner = wide(near) - 0.012
      const inner = end > 0 ? 0.36 : 0.5
      plate(into, end, [side * inner, side * corner], [low, high], paint)
      if (!detail) continue
      const [a, b] = [wide(near) + 0.004, wide(far) + 0.004]
      into.facing(
        [side, 0, 0],
        [
          [side * a, low, near],
          [side * b, low, far],
          [side * b, high, far],
          [side * a, high, near],
        ],
        paint,
      )
    }
    if (!detail) continue
    for (const z of [0.72, -0.42])
      for (let i = 1; i < DOOR_GAP_LINES.length; i++) {
        const [[a, low], [b, high]] = [DOOR_GAP_LINES[i - 1], DOOR_GAP_LINES[i]]
        into.facing(
          [side, 0, 0],
          [
            [side * a, low, z - 0.006],
            [side * a, low, z + 0.006],
            [side * b, high, z + 0.006],
            [side * b, high, z - 0.006],
          ],
          BLACK,
        )
      }
    into.box([side * 0.858, 0.77, -0.25], [0.03, 0.025, 0.16], 0, BLACK)
  }
  plate(into, 1, [-0.32, 0.32], [0.52, 0.61], BLACK)
  plate(into, 1, [-0.6, 0.6], [0.26, 0.37], BLACK)
  plate(into, -1, [-0.66, 0.66], [0.25, 0.38], BLACK)
  if (!detail) return
  plate(into, 1, [-0.26, 0.26], [0.39, 0.5], PLATE, 0.008)
  plate(into, -1, [-0.26, 0.26], [0.45, 0.56], PLATE, 0.008)
}

function mirrors(into: Builder) {
  for (const side of [-1, 1])
    into.box([side * 0.89, 0.93, 0.62], [0.18, 0.11, 0.09], 0, WHITE)
}

/** Everything but the skin, all of it the same `part`. */
function extras(build: (into: Builder) => void, part: number) {
  const into = new Builder()
  into.mark = part
  build(into)
  const geometry = into.geometry()
  // The skin has the same kind of numbers, or they could not be one mesh.
  for (const name of ['normal', 'color']) {
    const from = geometry.getAttribute(name)
    const { count, itemSize } = from
    const values = Array.from({ length: count * itemSize }, (_, at) =>
      from.getComponent(Math.floor(at / itemSize), at % itemSize),
    )
    geometry.setAttribute(
      name,
      new BufferAttribute(new Float32Array(values), itemSize),
    )
  }
  return geometry
}

/** How many corners of the shape to draw, up close and from further away. */
export type Ranges = { close: Range; simple: Range }
type Range = { start: number; count: number }

/**
 * A car, and behind it in the same mesh another one with hardly any corners,
 * for the distance and for its shadow. Draw only one of the two.
 */
export function carShape(kind: Kind) {
  const [close, simple] = [true, false].map((detail) => [
    skin(kind, detail),
    extras((into) => {
      wheels(into, detail)
      fittings(into, detail)
    }, PART.plain),
    ...(detail ? [extras(mirrors, PART.loose)] : []),
  ])
  const count = (parts: ReadonlyArray<BufferGeometry>) =>
    parts.reduce((sum, part) => sum + part.getIndex()!.count, 0)
  const first = count(close)
  const ranges: Ranges = {
    close: { start: 0, count: first },
    simple: { start: first, count: count(simple) },
  }
  return { geometry: mergeGeometries([...close, ...simple]), ranges }
}

/** How thick snow lies on a car, in metres. */
const SNOW_ON_CAR_M = 0.055
/**
 * Paint in the colour of each car, on its steel and nowhere else. Snow is thick
 * on the roof and the bonnet, thin on the glass, and not on lamps and wheels.
 */
export function carPaint() {
  const material = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.24,
    metalness: 0.3,
  })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.lying = lying
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float lying;\nvarying float vPart;',
      )
      .replace(
        '#include <color_vertex>',
        `#include <color_vertex>
        vPart = color.a;
        #ifdef USE_INSTANCING_COLOR
          vColor.rgb = color.rgb * mix( vec3( 1.0 ), instanceColor.rgb, step( 0.7, vPart ) );
        #endif`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        // Not on what is only stuck on, or that would come off.
        if ( vPart > 0.9 || abs( vPart - ${PART.glass.toFixed(2)} ) < 0.1 )
          transformed.y += lying * ${SNOW_ON_CAR_M} * smoothstep( 0.8, 0.98, normal.y );`,
      )
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      '#include <common>\nvarying float vPart;',
    )
  }
  material.customProgramCacheKey = () => 'car'
  return underSnow(
    material,
    'smoothstep( 0.55, 0.95, upward ) * ( vPart > 0.7 ? 1.0 : vPart > 0.3 ? 0.15 + 0.75 * smoothstep( 0.42, 0.62, rough2 ) : 0.0 )',
  )
}
