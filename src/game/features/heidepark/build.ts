import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  Float32BufferAttribute,
  InstancedMesh,
  Matrix4,
  Quaternion,
  SRGBColorSpace,
  Shape,
  ShapeGeometry,
  Vector2,
  Vector3,
} from 'three'
import type { Material } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { Builder, shade, tint } from '../../outdoors/builder'
import type { Tint, Vec } from '../../outdoors/builder'
import {
  BOARD,
  BOOTHS,
  COASTER,
  FENCES,
  GATE,
  GATEHOUSES,
  HUTS,
  ISLAND,
  LAKES,
  MIDDLE,
  PARK,
  PATHS,
  RAILWAY,
  RAPIDS,
  SQUARES,
  STATION,
  STATION_POSTS,
  TRACKS,
  seededDice,
} from './layout'
import type { House } from './layout'
import { CAR, CAR_FLOOR_HEIGHT_M, ROW, frameAt, track } from './track'

/**
 * Everything in the park that does not move, in as few meshes as it takes. All
 * of it is placed in metres from `MIDDLE`, because numbers in the thousands are
 * too coarse for the small things.
 */
type Points = ReadonlyArray<readonly [number, number]>
const near = (points: Points): Array<readonly [number, number]> =>
  points.map(([x, z]) => [x - MIDDLE.x, z - MIDDLE.z])
const closer = <T extends { x: number; z: number }>(at: T): T => ({
  ...at,
  x: at.x - MIDDLE.x,
  z: at.z - MIDDLE.z,
})

const GRAIN = 1.2
const OAK = tint('#6d5038')
const PALE = tint('#d9bd92')
const WHITE = tint('#ffffff')
const CREAM = tint('#f4ead2')
const IRON = tint('#2c3130')
const HEATHER = tint('#7a3f73')
const LEAF = tint('#4d7a49')

type Parts = Record<
  'wood' | 'brick' | 'plaster' | 'tiles' | 'plain' | 'glass' | 'stone',
  Builder
>

/** A roof with its ridge along x or along z. */
function roof(
  { tiles, wood }: Parts,
  {
    x,
    z,
    w,
    d,
    low,
    rise,
    ridge,
  }: {
    x: number
    z: number
    w: number
    d: number
    low: number
    rise: number
    ridge: 'x' | 'z'
  },
) {
  const [long, half] = ridge === 'x' ? [w / 2, d / 2] : [d / 2, w / 2]
  const at = (along: number, out: number, y: number): Vec =>
    ridge === 'x' ? [x + along, y, z + out] : [x + out, y, z + along]
  const slope = Math.hypot(half, rise)
  for (const side of [-1, 1]) {
    const corners = (lift: number): Array<Vec> => [
      at(-long, side * half, low + lift),
      at(long, side * half, low + lift),
      at(long, 0, low + rise + lift),
      at(-long, 0, low + rise + lift),
    ]
    const uv = (_: Vec, index: number) =>
      [
        index === 1 || index === 2 ? (long * 2) / 2.2 : 0,
        index > 1 ? slope / 2.2 : 0,
      ] as const
    tiles.facing([0, 1, 0], corners(0.12), WHITE, uv)
    wood.facing([0, -1, 0], corners(0), shade(OAK, 0.8), uv)
    // The boards along both gables.
    for (const end of [-1, 1])
      wood.bar(
        at(end * long, side * half, low + 0.04),
        at(end * long, 0, low + rise + 0.04),
        0.2,
        CREAM,
      )
  }
  tiles.pipe(
    at(-long, 0, low + rise + 0.12),
    at(long, 0, low + rise + 0.12),
    0.13,
    WHITE,
  )
}

/** Brick below, plaster between dark beams above, as on the farms around here. */
function house(parts: Parts, { x, z, w, d, walls, rise }: House) {
  const { brick, plaster, wood, glass, plain } = parts
  const sill = Math.min(1, walls * 0.3)
  brick.box([x, 0, z], [w, sill, d], 0, WHITE, 1.6)
  plaster.box([x, sill, z], [w - 0.08, walls - sill, d - 0.08], 0, CREAM, 2.4)
  for (const end of [-1, 1]) {
    const face = x + end * (w / 2 - 0.04)
    plaster.facing(
      [end, 0, 0],
      [
        [face, walls, z - d / 2],
        [face, walls, z + d / 2],
        [face, walls + rise, z],
      ],
      CREAM,
      ([, y, pz]) => [pz / 2.4, y / 2.4],
    )
    const out = x + end * (w / 2 - 0.01)
    const beam = (a: [number, number], b: [number, number]) =>
      wood.bar([out, a[1], z + a[0]], [out, b[1], z + b[0]], 0.17, OAK)
    const half = d / 2 - 0.08
    for (const y of [sill + 0.05, walls]) beam([-half, y], [half, y])
    const posts = 4
    for (let i = 0; i <= posts; i++) {
      const at = -half + (i / posts) * half * 2
      beam([at, sill], [at, walls])
      const top = walls + rise * (1 - Math.abs(at) / (d / 2)) - 0.1
      if (Math.abs(at) < half - 0.1) beam([at, walls], [at, top])
    }
    beam([-half, sill], [-half / 2, walls])
    beam([half, sill], [half / 2, walls])
    beam([-half * 0.5, walls + rise * 0.48], [half * 0.5, walls + rise * 0.48])
    // Two windows below, and one under the roof.
    for (const [aside, y] of [
      [-half * 0.25, sill + (walls - sill) * 0.55],
      [half * 0.25, sill + (walls - sill) * 0.55],
    ]) {
      const size = half * 0.36
      plain.box(
        [out, y - size, z + aside],
        [0.1, size * 2, size * 1.1],
        0,
        CREAM,
      )
      glass.box(
        [out + end * 0.03, y - size * 0.86, z + aside],
        [0.1, size * 1.72, size * 0.84],
        0,
        WHITE,
      )
    }
  }
  for (const side of [-1, 1]) {
    const out = z + side * (d / 2 - 0.01)
    const beam = (a: [number, number], b: [number, number]) =>
      wood.bar([x + a[0], a[1], out], [x + b[0], b[1], out], 0.17, OAK)
    const half = w / 2 - 0.08
    for (const y of [sill + 0.05, (sill + walls) / 2, walls - 0.08])
      beam([-half, y], [half, y])
    for (let i = 0; i <= 4; i++) {
      const at = -half + (i / 4) * half * 2
      beam([at, sill], [at, walls])
    }
  }
  roof(parts, {
    x,
    z,
    w: w + 0.9,
    d: d + 1.1,
    low: walls - (rise * 0.55) / (d / 2),
    rise: rise * (1 + 0.55 / (d / 2)),
    ridge: 'x',
  })
}

/** Iron bars between posts of brick. */
function fence({ plain, brick }: Parts, from: Vec, to: Vec) {
  const long = Math.hypot(to[0] - from[0], to[2] - from[2])
  const count = Math.ceil(long / 5)
  const at = (share: number, y: number): Vec => [
    from[0] + (to[0] - from[0]) * share,
    y,
    from[2] + (to[2] - from[2]) * share,
  ]
  for (let i = 0; i <= count; i++) {
    brick.box(at(i / count, 0), [0.4, 1.75, 0.4], 0, WHITE, 1.6)
    plain.box(at(i / count, 1.75), [0.5, 0.08, 0.5], 0, IRON)
  }
  for (const y of [0.25, 1.5]) plain.bar(at(0, y), at(1, y), 0.05, IRON)
  const bars = Math.ceil(long / 0.42)
  for (let i = 1; i < bars; i++)
    plain.bar(at(i / bars, 0.2), at(i / bars, 1.62), 0.025, IRON)
}

/** Two boards along a line, to keep people away from the rails. */
function rail({ wood }: Parts, from: Vec, to: Vec) {
  const long = Math.hypot(to[0] - from[0], to[2] - from[2])
  const count = Math.ceil(long / 3)
  const at = (share: number, y: number): Vec => [
    from[0] + (to[0] - from[0]) * share,
    y,
    from[2] + (to[2] - from[2]) * share,
  ]
  for (let i = 0; i <= count; i++)
    wood.box(at(i / count, 0), [0.13, 1.2, 0.13], 0, PALE, GRAIN)
  for (const y of [0.55, 1.08])
    wood.bar(at(0, y), at(1, y), 0.11, shade(PALE, 0.9))
}

const FLAGS = ['#c8372f', '#f0b429', '#2f7f86', '#7a3f73']
function gate(parts: Parts) {
  const { wood, plain } = parts
  const { x, z } = closer(GATE)
  for (const one of GATEHOUSES) house(parts, closer(one))
  // Two beams from house to house, with the name between them.
  const reach = GATE.half + 0.3
  for (const y of [
    SIGN.y - SIGN.high / 2 - 0.14,
    SIGN.y + SIGN.high / 2 + 0.14,
  ])
    wood.bar([x, y, z - reach], [x, y, z + reach], 0.26, OAK)
  for (const side of [-1, 1])
    wood.box(
      [x, 0, z + side * (GATE.half - 0.05)],
      [0.3, SIGN.y + SIGN.high / 2 + 0.4, 0.3],
      0,
      OAK,
      GRAIN,
    )
  for (const [index, booth] of BOOTHS.map(closer).entries()) {
    parts.brick.box([booth.x, 0, booth.z], [booth.w, 1, booth.d], 0, WHITE, 1.6)
    parts.glass.box(
      [booth.x, 1, booth.z],
      [booth.w - 0.1, 1.1, booth.d - 0.1],
      0,
      WHITE,
    )
    plain.box(
      [booth.x, 2.1, booth.z],
      [booth.w + 0.6, 0.14, booth.d + 0.5],
      0,
      index ? LEAF : HEATHER,
    )
  }
  for (const [from, to] of FENCES)
    fence(parts, [x, 0, from - MIDDLE.z], [x, 0, to - MIDDLE.z])
  // Flags on both sides of the way in.
  for (let i = 0; i < 8; i++) {
    const side = i % 2 ? 1 : -1
    const [px, pz] = [x - 5 - Math.floor(i / 2) * 5, z + side * 13]
    plain.pipe([px, 0, pz], [px, 7.6, pz], [0.07, 0.04], CREAM)
    const paint = tint(FLAGS[Math.floor(i / 2)])
    const wave = (share: number, y: number): Vec => [
      px + share * 1.7,
      y - share * 0.12,
      pz + Math.sin(share * 5 + i) * 0.13 * share,
    ]
    for (let step = 0; step < 6; step++) {
      const cloth = [
        wave(step / 6, 6.3),
        wave((step + 1) / 6, 6.3),
        wave((step + 1) / 6, 7.5),
        wave(step / 6, 7.5),
      ]
      plain.face(cloth, paint)
      plain.face([...cloth].reverse(), paint)
    }
  }
}

/** The name over the gate, and the one on the station. */
export const SIGN = { y: 4.5, high: 1.3, wide: 9.4 }
export const NAME = { y: 4.45, high: 1.2, wide: 6 }

function station(parts: Parts) {
  const { wood, plain } = parts
  const { x, z, w, d } = closer(STATION)
  const middle = COASTER.x - MIDDLE.x
  const low = 3.5
  for (const post of STATION_POSTS) {
    const [px, pz] = [post.x - MIDDLE.x, post.z - MIDDLE.z]
    for (const side of [px, middle + 1.6]) {
      wood.box([side, 0, pz], [0.28, low, 0.28], 0, OAK, GRAIN)
      for (const way of [-1, 1])
        wood.bar([side, low - 0.9, pz], [side, low, pz + way * 0.9], 0.14, OAK)
    }
    wood.bar([px, low, pz], [middle + 1.6, low, pz], 0.24, OAK)
  }
  for (const side of [x - w / 2 + 0.6, middle + 1.6])
    wood.bar([side, low, z - d / 2], [side, low, z + d / 2], 0.24, OAK)
  roof(parts, {
    x,
    z,
    w: w + 1.6,
    d: d + 1,
    low: low - 0.1,
    rise: 2.6,
    ridge: 'z',
  })
  // The edge of the platform, which nobody steps over while a train is coming.
  plain.box([middle - 1.05, 0, z], [0.16, 0.05, d], 0, tint('#f0b429'))
  const [north, south] = [z - d / 2, z + d / 2]
  const edge = TRACKS.minX - MIDDLE.x
  rail(parts, [edge, 0, TRACKS.minZ - MIDDLE.z], [edge, 0, north])
  rail(parts, [edge, 0, south], [edge, 0, TRACKS.maxZ - MIDDLE.z])
  for (const side of [TRACKS.minZ, TRACKS.maxZ])
    rail(
      parts,
      [edge, 0, side - MIDDLE.z],
      [TRACKS.maxX - MIDDLE.x, 0, side - MIDDLE.z],
    )
}

/** Stones along the water. */
function shores({ stone }: Parts) {
  const paint = tint('#a39c90')
  const edge = (line: Points) =>
    line.forEach(([ax, az], index) => {
      const [bx, bz] = line[(index + 1) % line.length]
      const long = Math.hypot(bx - ax, bz - az)
      if (long < 0.02) return
      stone.box(
        [(ax + bx) / 2, 0, (az + bz) / 2],
        [long + 0.1, 0.14 + seededDice(ax, az) * 0.07, 0.42],
        -Math.atan2(bz - az, bx - ax),
        shade(paint, 0.75 + seededDice(bx, bz) * 0.35),
        1.7,
      )
    })
  for (const shore of [...LAKES, ISLAND]) edge(near(shore))
  const { left, right } = banks(near(RAPIDS.line), RAPIDS.half)
  edge(left)
  edge(right)
}

/** Both sides of a closed line, this far from it. */
function banks(line: Points, half: number) {
  const sides = line.map(([x, z], index) => {
    const [ax, az] = line[(index - 1 + line.length) % line.length]
    const [bx, bz] = line[(index + 1) % line.length]
    const long = Math.hypot(bx - ax, bz - az) || 1
    const [nx, nz] = [-(bz - az) / long, (bx - ax) / long]
    return [
      [x + nx * half, z + nz * half],
      [x - nx * half, z - nz * half],
    ] as const
  })
  return { left: sides.map(([a]) => a), right: sides.map(([, b]) => b) }
}

/** All the water, flat on the ground. */
export function water() {
  const flat = (ring: Points) => ring.map(([x, z]) => new Vector2(x, -z))
  const pieces = LAKES.map((shore, index) => {
    const shape = new Shape(flat(near(shore)))
    if (index === 2) shape.holes.push(new Shape(flat(near(ISLAND))))
    return new ShapeGeometry(shape).rotateX(-Math.PI / 2)
  })
  const { left, right } = banks(near(RAPIDS.line), RAPIDS.half)
  left.forEach((from, index) => {
    const next = (index + 1) % left.length
    pieces.push(
      new ShapeGeometry(
        new Shape(flat([from, left[next], right[next], right[index]])),
      ).rotateX(-Math.PI / 2),
    )
  })
  return mergeGeometries(pieces)
}

const unit = new BoxGeometry(1, 1, 1)
const UP = new Vector3(0, 1, 0)

/** Many beams of the same wood, from one point to another, as one mesh. */
function beams(
  list: ReadonlyArray<readonly [from: Vector3, to: Vector3, thick: number]>,
  material: Material,
) {
  const mesh = new InstancedMesh(unit, material, list.length)
  const [way, side, over] = [new Vector3(), new Vector3(), new Vector3()]
  const [matrix, size, middle] = [new Matrix4(), new Vector3(), new Vector3()]
  const color = new Color()
  list.forEach(([from, to, thick], index) => {
    way.subVectors(to, from)
    const long = way.length()
    way.normalize()
    side.crossVectors(Math.abs(way.y) > 0.98 ? new Vector3(1, 0, 0) : UP, way)
    side.normalize()
    over.crossVectors(way, side)
    matrix
      .makeBasis(side, over, way)
      .scale(size.set(thick, thick, long))
      .setPosition(middle.addVectors(from, to).multiplyScalar(0.5))
    mesh.setMatrixAt(index, matrix)
    mesh.setColorAt(
      index,
      color.setScalar(0.74 + seededDice(middle.x, middle.z, middle.y) * 0.32),
    )
  })
  mesh.castShadow = mesh.receiveShadow = true
  mesh.computeBoundingSphere()
  return mesh
}

/** Metres between two frames of timber, and between two of their levels. */
const TIMBER_FRAME_EVERY_M = 4.6
const LEVELS = 5.2

/** The timber that holds the track up. */
function timber() {
  const list: Array<readonly [Vector3, Vector3, number]> = []
  const { long } = track()
  const count = Math.round(long / TIMBER_FRAME_EVERY_M)
  type Frame = { low: number; at: (side: number, y: number) => Vector3 }
  let before: Frame | null = null
  for (let i = 0; i < count; i++) {
    const { at, turn } = frameAt((i / count) * long)
    const side = new Vector3(1, 0, 0).applyQuaternion(turn).setY(0).normalize()
    const [x, z] = [at.x - MIDDLE.x, at.z - MIDDLE.z]
    const high = at.y - 0.62
    if (high < 0.6) {
      before = null
      continue
    }
    const spread = (y: number) => 1 + (high - y) * 0.1
    const frame: Frame = {
      low: high,
      at: (way, y) =>
        new Vector3(x, y, z).addScaledVector(side, way * spread(y)),
    }
    const legs = high > 20 ? [-1, 0, 1] : [-1, 1]
    for (const leg of legs)
      list.push([frame.at(leg, 0), frame.at(leg, high), 0.26])
    list.push([frame.at(-1.35, high), frame.at(1.35, high), 0.26])
    const levels = Math.max(1, Math.round(high / LEVELS))
    for (let level = 0; level < levels; level++) {
      const [y, top] = [(level / levels) * high, ((level + 1) / levels) * high]
      if (level) list.push([frame.at(-1, y), frame.at(1, y), 0.16])
      const way = (level + i) % 2 ? 1 : -1
      list.push([frame.at(way, y), frame.at(-way, top), 0.13])
      list.push([frame.at(-way, y), frame.at(way, top), 0.13])
    }
    if (before) {
      const shared = Math.min(before.low, high)
      const floors = Math.max(1, Math.round(shared / LEVELS))
      for (const leg of [-1, 1])
        for (let level = 1; level <= floors; level++) {
          const y = (level / floors) * shared
          list.push([before.at(leg, y), frame.at(leg, y), 0.15])
          if ((i + level) % 3 === 0)
            list.push([
              before.at(leg, y - shared / floors),
              frame.at(leg, y),
              0.12,
            ])
        }
    }
    before = frame
  }
  return list
}

/** Draws the outline of something along the whole track. */
function swept(
  outlines: ReadonlyArray<{ corners: Points; paint: Tint }>,
  every: number,
) {
  const { long } = track()
  const count = Math.round(long / every)
  const frames = Array.from({ length: count + 1 }, (_, i) => {
    const { at, turn } = frameAt((i / count) * long)
    return { at: at.setX(at.x - MIDDLE.x).setZ(at.z - MIDDLE.z), turn }
  })
  const position: Array<number> = []
  const color: Array<number> = []
  const uv: Array<number> = []
  const index: Array<number> = []
  const point = new Vector3()
  for (const { corners, paint } of outlines)
    corners.forEach((from, corner) => {
      const to = corners[(corner + 1) % corners.length]
      const first = position.length / 3
      frames.forEach(({ at, turn }, i) => {
        for (const [end, [x, y]] of [from, to].entries()) {
          point.set(x, y, 0).applyQuaternion(turn).add(at)
          position.push(point.x, point.y, point.z)
          color.push(...paint)
          uv.push((i * every) / GRAIN, end * 0.25)
        }
        if (!i) return
        const b = first + i * 2
        index.push(b - 2, b, b - 1, b - 1, b, b + 1)
      })
    })
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(color, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

/** Corners against the clock, for whoever looks along the track. */
const box = (x: number, y: number, w: number, h: number): Points => [
  [x - w / 2, y - h / 2],
  [x + w / 2, y - h / 2],
  [x + w / 2, y + h / 2],
  [x - w / 2, y + h / 2],
]

const GAUGE = 0.56
const RAILING = { out: 1.32, up: 0.72 }

/** The roller coaster without its trains. */
export function coaster(wood: Material, bulb: Material) {
  const { long } = track()
  const pale = shade(PALE, 1.05)
  const rails = swept(
    [-1, 1].flatMap((side) => [
      { corners: box(side * GAUGE, -0.2, 0.24, 0.34), paint: pale },
      ...[RAILING.up, RAILING.up / 2].map((up) => ({
        corners: box(side * RAILING.out, up, 0.07, 0.09),
        paint: pale,
      })),
    ]),
    1,
  )
  const steel = swept(
    [-1, 1].map((side) => ({
      corners: box(side * GAUGE, -0.015, 0.13, 0.03),
      paint: tint('#9aa0a3'),
    })),
    1,
  )
  const across: Array<readonly [Vector3, Vector3, number]> = []
  const lights: Array<Vector3> = []
  const local = ({ at, turn }: ReturnType<typeof frameAt>) => {
    const [x, y, z] = [at.x - MIDDLE.x, at.y, at.z - MIDDLE.z]
    return (side: number, up: number) =>
      new Vector3(side, up, 0).applyQuaternion(turn).add({ x, y, z })
  }
  for (let s = 0; s < long; s += 0.9) {
    const on = local(frameAt(s))
    across.push([on(-0.95, -0.44), on(0.95, -0.44), 0.15])
  }
  for (let s = 0; s < long; s += 2.7) {
    const on = local(frameAt(s))
    // Not on the platform.
    if (s < 34 || s > long - 4) continue
    for (const side of [-1, 1])
      across.push([
        on(side * RAILING.out, -0.5),
        on(side * RAILING.out, RAILING.up),
        0.09,
      ])
    across.push([on(-RAILING.out, -0.5), on(RAILING.out, -0.5), 0.12])
    lights.push(on(-RAILING.out, RAILING.up + 0.1))
  }
  const bulbs = new InstancedMesh(
    new BoxGeometry(0.09, 0.09, 0.09),
    bulb,
    lights.length,
  )
  lights.forEach((at, index) =>
    bulbs.setMatrixAt(index, new Matrix4().setPosition(at)),
  )
  bulbs.computeBoundingSphere()
  return { rails, steel, beams: beams([...timber(), ...across], wood), bulbs }
}

/** One car, looking along +z, with the floor between the rails at its middle. */
export function car(paint: string, isFirst: boolean) {
  const built = new Builder()
  const body = tint(paint)
  const dark = tint('#23262a')
  const seat = tint('#7a4a35')
  const [wide, long] = [1.42, CAR - 0.18]
  built.box([0, CAR_FLOOR_HEIGHT_M - 0.12, 0], [wide, 0.12, long], 0, dark)
  for (const side of [-1, 1]) {
    built.box(
      [side * (wide / 2), CAR_FLOOR_HEIGHT_M - 0.1, 0],
      [0.07, 0.52, long],
      0,
      body,
    )
    built.box(
      [side * (wide / 2), CAR_FLOOR_HEIGHT_M + 0.42, 0],
      [0.1, 0.05, long],
      0,
      CREAM,
    )
    for (const z of [-0.8, 0.8])
      for (const way of [-0.09, 0.09])
        built.box([side * GAUGE, 0, z + way], [0.09, 0.2, 0.13], 0, dark)
  }
  built.box(
    [0, CAR_FLOOR_HEIGHT_M - 0.1, -long / 2],
    [wide, 0.86, 0.08],
    0,
    body,
  )
  built.box([0, CAR_FLOOR_HEIGHT_M - 0.1, long / 2], [wide, 0.5, 0.08], 0, body)
  for (const row of [-ROW / 2, ROW / 2])
    for (const side of [-0.36, 0.36]) {
      built.box(
        [side, CAR_FLOOR_HEIGHT_M, row - 0.08],
        [0.6, 0.2, 0.5],
        0,
        seat,
      )
      built.box(
        [side, CAR_FLOOR_HEIGHT_M + 0.16, row - 0.37],
        [0.6, 0.44, 0.1],
        0,
        seat,
      )
      // The bar that holds you down, or that you hold on to.
      built.bar(
        [side - 0.27, CAR_FLOOR_HEIGHT_M + 0.5, row + 0.36],
        [side + 0.27, CAR_FLOOR_HEIGHT_M + 0.5, row + 0.36],
        0.05,
        tint('#c9ced0'),
      )
      built.bar(
        [side, CAR_FLOOR_HEIGHT_M, row + 0.42],
        [side, CAR_FLOOR_HEIGHT_M + 0.5, row + 0.36],
        0.05,
        tint('#c9ced0'),
      )
    }
  if (isFirst) {
    // A blunt nose with two lamps.
    const [y0, y1] = [CAR_FLOOR_HEIGHT_M - 0.1, CAR_FLOOR_HEIGHT_M + 0.44]
    const [a, b] = [long / 2, long / 2 + 0.55]
    const [w, n] = [wide / 2, wide / 2 - 0.28]
    const nose = (corners: Array<Vec>, out: Vec, light = 1) =>
      built.facing(out, corners, shade(body, light))
    nose(
      [
        [-w, y1, a],
        [w, y1, a],
        [n, y1 - 0.2, b],
        [-n, y1 - 0.2, b],
      ],
      [0, 1, 0.4],
    )
    nose(
      [
        [-n, y0, b],
        [n, y0, b],
        [n, y1 - 0.2, b],
        [-n, y1 - 0.2, b],
      ],
      [0, 0, 1],
      0.9,
    )
    for (const side of [-1, 1]) {
      nose(
        [
          [side * w, y0, a],
          [side * n, y0, b],
          [side * n, y1 - 0.2, b],
          [side * w, y1, a],
        ],
        [side, 0, 0.5],
        0.8,
      )
      built.box([side * 0.26, y0 + 0.12, b], [0.15, 0.14, 0.05], 0, CREAM)
    }
  }
  return built.geometry()
}

export function build() {
  const parts: Parts = {
    wood: new Builder(),
    brick: new Builder(),
    plaster: new Builder(),
    tiles: new Builder(),
    plain: new Builder(),
    glass: new Builder(),
    stone: new Builder(),
  }
  gate(parts)
  for (const hut of HUTS) house(parts, closer(hut))
  station(parts)
  shores(parts)
  // The board with the map stands on two posts.
  const { x, z, turn } = closer(BOARD)
  for (const side of [-1.15, 1.15])
    parts.wood.box(
      [x + Math.cos(turn) * side, 0, z - Math.sin(turn) * side],
      [0.14, 2.5, 0.14],
      turn,
      OAK,
      GRAIN,
    )
  // Rails for a train that will come one day.
  const steel = tint('#7d7772')
  const line = near(RAILWAY)
  const { left, right } = banks(line, 0.38)
  for (const side of [left, right])
    side.forEach(([ax, az], index) => {
      const [bx, bz] = side[(index + 1) % side.length]
      parts.plain.bar([ax, 0.1, az], [bx, 0.1, bz], 0.07, steel)
    })
  const ties: Array<Matrix4> = []
  let rest = 0
  line.forEach(([ax, az], index) => {
    const [bx, bz] = line[(index + 1) % line.length]
    const long = Math.hypot(bx - ax, bz - az)
    const turned = new Quaternion().setFromAxisAngle(
      UP,
      Math.atan2(bx - ax, bz - az),
    )
    let s = rest
    for (; s < long; s += 0.75)
      ties.push(
        new Matrix4().compose(
          new Vector3(
            ax + ((bx - ax) * s) / long,
            0.03,
            az + ((bz - az) * s) / long,
          ),
          turned,
          new Vector3(1.25, 0.07, 0.2),
        ),
      )
    rest = s - long
  })
  return {
    ...(Object.fromEntries(
      Object.entries(parts).map(([name, part]) => [name, part.geometry()]),
    ) as Record<keyof Parts, BufferGeometry>),
    ties,
    unit,
  }
}

/** The ground goes on a little further than you can walk. */
const GROUND_BEYOND_M = 60
export const GROUND = {
  minX: PARK.minX - GROUND_BEYOND_M,
  minZ: PARK.minZ - GROUND_BEYOND_M,
  wide: PARK.maxX - PARK.minX + GROUND_BEYOND_M * 2,
  deep: PARK.maxZ - PARK.minZ + GROUND_BEYOND_M * 2,
}
const DOTS = 4

const pen2d = (width: number, height: number) => {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas.getContext('2d')!
}
const trace = (pen: CanvasRenderingContext2D, line: Points) => {
  pen.beginPath()
  line.forEach(([x, z]) => pen.lineTo(x, z))
}

/**
 * What the ground is made of, seen from above: red for paths, green for squares
 * and blue for gravel. The rest is grass.
 */
export function groundMask() {
  const pen = pen2d(GROUND.wide * DOTS, GROUND.deep * DOTS)
  pen.fillStyle = '#000000'
  pen.fillRect(0, 0, pen.canvas.width, pen.canvas.height)
  pen.setTransform(DOTS, 0, 0, DOTS, -GROUND.minX * DOTS, -GROUND.minZ * DOTS)
  pen.lineCap = pen.lineJoin = 'round'
  pen.strokeStyle = pen.fillStyle = '#0000ff'
  pen.lineWidth = 2.4
  trace(pen, RAILWAY)
  pen.closePath()
  pen.stroke()
  // Below the track, nothing grows.
  const { spots } = track()
  pen.lineWidth = 7
  trace(
    pen,
    spots.map(({ x, z }) => [x, z] as const),
  )
  pen.closePath()
  pen.stroke()
  pen.strokeStyle = '#ff0000'
  for (const { half, line } of PATHS) {
    pen.lineWidth = half * 2
    trace(pen, line)
    pen.stroke()
  }
  pen.fillStyle = '#00ff00'
  for (const { x, z, r } of SQUARES) {
    pen.beginPath()
    pen.arc(x, z, r, 0, Math.PI * 2)
    pen.fill()
  }
  const { x, z, w, d } = STATION
  pen.fillRect(x - w / 2 - 1, z - d / 2, w + 1, d)
  pen.fillRect(GATE.x - 34, GATE.z - 14, 34, 28)
  pen.fillRect(GATE.x - 4, GATE.z - GATE.half, 12, GATE.half * 2)
  return new CanvasTexture(pen.canvas)
}

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
const picture = (pen: CanvasRenderingContext2D) => {
  const texture = new CanvasTexture(pen.canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

/** Plain letters on a coloured board, and nobody's logo. */
export function sign(text: string, paint: string, wide: number, high: number) {
  const pen = pen2d(1024, Math.round((1024 * high) / wide))
  const { width, height } = pen.canvas
  pen.fillStyle = paint
  pen.fillRect(0, 0, width, height)
  pen.strokeStyle = '#e9c66b'
  pen.lineWidth = 7
  pen.strokeRect(12, 12, width - 24, height - 24)
  pen.fillStyle = '#fbf1d6'
  pen.textAlign = 'center'
  pen.textBaseline = 'middle'
  pen.font = `800 ${Math.round(height * 0.66)}px ${FONT}`
  pen.fillText(text, width / 2, height * 0.53, width * 0.86)
  return picture(pen)
}

export const MAP_BOARD = { wide: 2.3, high: 1.55, y: 1.65 }
/** The park from above, drawn from the same lines that it is built from. */
export function mapPicture() {
  const wide = 1024
  const pen = pen2d(wide, Math.round((wide * MAP_BOARD.high) / MAP_BOARD.wide))
  const { height } = pen.canvas
  pen.fillStyle = '#cfe0a8'
  pen.fillRect(0, 0, wide, height)
  const dots = (wide - 40) / (PARK.maxX - PARK.minX)
  const top = (height - (PARK.maxZ - PARK.minZ) * dots) / 2 + 24
  pen.save()
  pen.setTransform(
    dots,
    0,
    0,
    dots,
    20 - PARK.minX * dots,
    top - PARK.minZ * dots,
  )
  pen.lineCap = pen.lineJoin = 'round'
  pen.fillStyle = pen.strokeStyle = '#5aa9c9'
  for (const [index, shore] of LAKES.entries()) {
    trace(pen, shore)
    pen.fill()
    if (index !== 2) continue
    pen.fillStyle = '#cfe0a8'
    trace(pen, ISLAND)
    pen.fill()
    pen.fillStyle = '#5aa9c9'
  }
  const stroke = (
    line: Points,
    paint: string,
    thick: number,
    closed = true,
  ) => {
    pen.strokeStyle = paint
    pen.lineWidth = thick
    trace(pen, line)
    if (closed) pen.closePath()
    pen.stroke()
  }
  stroke(RAPIDS.line, '#5aa9c9', RAPIDS.half * 2)
  for (const { half, line } of PATHS)
    stroke(line, '#fbf3df', half * 2 + 1, false)
  stroke(RAILWAY, '#6b5f58', 1)
  stroke(
    track().spots.map(({ x, z }) => [x, z] as const),
    '#a8322d',
    2.6,
  )
  pen.restore()
  const label = (text: string, at: { x: number; z: number }, up = 0) => {
    const [x, y] = [
      20 + (at.x - PARK.minX) * dots,
      top + (at.z - PARK.minZ) * dots,
    ]
    pen.font = `800 30px ${FONT}`
    pen.lineWidth = 7
    pen.strokeStyle = '#fbf3df'
    pen.fillStyle = '#3b2a35'
    pen.textAlign = 'center'
    pen.strokeText(text, x, y + up)
    pen.fillText(text, x, y + up)
  }
  label('Koloss', { x: COASTER.x + 56, z: COASTER.z - 20 })
  label('You are here', { x: GATE.x + 34, z: GATE.z }, 44)
  pen.fillStyle = '#7a3f73'
  pen.fillRect(0, 0, wide, 62)
  pen.fillStyle = '#fbf1d6'
  pen.font = `800 40px ${FONT}`
  pen.textBaseline = 'middle'
  pen.fillText('Heide Park', wide / 2, 33)
  return picture(pen)
}
