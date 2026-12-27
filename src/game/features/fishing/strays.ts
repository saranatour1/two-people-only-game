import {
  BufferGeometry,
  CapsuleGeometry,
  CatmullRomCurve3,
  Euler,
  Matrix4,
  Quaternion,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from 'three'
import type { CatchId } from '../../../../convex/lib/fishing.ts'
import type { StrayId } from './looks.ts'

type At = readonly [x: number, y: number, z: number]
type Part = { geometry: BufferGeometry; color: string }

const BLUE = { back: '#34588f', light: '#4470b0', dark: '#27426d' }
const BROWN = { back: '#d8b08a', dark: '#b58a66' }
const RED = { back: '#cf6d5a', dark: '#a9503f' }
const BLACK = '#1d1615'
const SIDES = [-1, 1] as const

const ball = (color: string, at: At, size: At, turn = 0): Part => ({
  color,
  geometry: new SphereGeometry(1, 20, 14).applyMatrix4(
    new Matrix4().compose(
      new Vector3(...at),
      new Quaternion().setFromEuler(new Euler(0, 0, turn)),
      new Vector3(...size),
    ),
  ),
})

function limb(color: string, from: At, to: At, thick: number): Part {
  const [start, end] = [new Vector3(...from), new Vector3(...to)]
  const along = end.clone().sub(start)
  return {
    color,
    geometry: new CapsuleGeometry(thick, along.length(), 4, 10).applyMatrix4(
      new Matrix4().compose(
        start.add(end).multiplyScalar(0.5),
        new Quaternion().setFromUnitVectors(
          new Vector3(0, 1, 0),
          along.normalize(),
        ),
        new Vector3(1, 1, 1),
      ),
    ),
  }
}

function arm(color: string, points: ReadonlyArray<At>, thick: number): Part {
  const PIECES = 48
  const ROUND = 8
  const curve = new CatmullRomCurve3(points.map((at) => new Vector3(...at)))
  const geometry = new TubeGeometry(curve, PIECES, thick, ROUND)
  const places = geometry.getAttribute('position')
  const [point, middle] = [new Vector3(), new Vector3()]
  for (let index = 0; index < places.count; index++) {
    const share = Math.floor(index / (ROUND + 1)) / PIECES
    curve.getPointAt(share, middle)
    point.fromBufferAttribute(places, index).sub(middle)
    point.multiplyScalar(1 - 0.75 * share).add(middle)
    places.setXYZ(index, point.x, point.y, point.z)
  }
  geometry.computeVertexNormals()
  return { color, geometry }
}

const lobster = (): Array<Part> => [
  ball(BLUE.back, [0.1, 0, 0], [0.17, 0.09, 0.075]),
  ...Array.from({ length: 5 }, (_, ring) =>
    ball(
      ring % 2 ? BLUE.dark : BLUE.light,
      [-0.08 - ring * 0.065, 0, 0],
      [0.055, 0.078 - ring * 0.007, 0.062 - ring * 0.005],
    ),
  ),
  ...[-0.55, 0, 0.55].map((turn) =>
    ball(
      BLUE.light,
      [-0.42 - 0.03 * Math.cos(turn), Math.sin(turn) * -0.07, 0],
      [0.065, 0.032, 0.014],
      turn,
    ),
  ),
  ...SIDES.flatMap((side) => [
    ball(BLACK, [0.25, side * 0.035, 0.045], [0.014, 0.014, 0.014]),
    limb(BLUE.back, [0.18, side * 0.06, 0], [0.24, side * 0.15, 0], 0.022),
    ball(BLUE.light, [0.31, side * 0.2, 0], [0.1, 0.055, 0.035], side * 0.25),
    limb(BLUE.light, [0.37, side * 0.235, 0], [0.47, side * 0.215, 0], 0.026),
    limb(BLUE.light, [0.36, side * 0.175, 0], [0.46, side * 0.145, 0], 0.02),
    arm(
      '#c8623a',
      [
        [0.26, side * 0.02, 0.01],
        [0.4, side * 0.03, 0.03],
        [0.55, side * 0.09, 0.02],
      ],
      0.006,
    ),
    ...[0.02, 0.09, 0.16].flatMap((x) => [
      limb(BLUE.dark, [x, side * 0.07, 0], [x - 0.02, side * 0.15, 0], 0.009),
      limb(
        BLUE.dark,
        [x - 0.02, side * 0.15, 0],
        [x - 0.06, side * 0.2, 0],
        0.007,
      ),
    ]),
  ]),
]

const shrimp = (): Array<Part> => [
  ball(BROWN.back, [0.2, 0.08, 0], [0.19, 0.095, 0.075], -0.1),
  limb(BROWN.back, [0.36, 0.09, 0], [0.45, 0.12, 0], 0.012),
  ...Array.from({ length: 6 }, (_, ring) => {
    const angle = ring * 0.36
    return ball(
      ring % 2 ? BROWN.dark : BROWN.back,
      [0.04 - Math.sin(angle) * 0.3, Math.cos(angle) * 0.3 - 0.225, 0],
      [0.075, 0.09 - ring * 0.008, 0.07 - ring * 0.006],
      angle,
    )
  }),
  ...SIDES.flatMap((side) => [
    ball(BROWN.dark, [-0.25, -0.31, side * 0.035], [0.075, 0.03, 0.03], 0.9),
    ball(BLACK, [0.34, 0.11, side * 0.05], [0.02, 0.02, 0.02]),
    arm(
      BROWN.dark,
      [
        [0.36, 0.08, side * 0.02],
        [0.48, 0.2, side * 0.05],
        [0.3, 0.32, side * 0.07],
        [0.02, 0.33, side * 0.08],
      ],
      0.007,
    ),
    ...[0.08, 0.16, 0.24].map((x) =>
      limb(
        BROWN.dark,
        [x, 0.01, side * 0.03],
        [x - 0.04, -0.13, side * 0.05],
        0.009,
      ),
    ),
  ]),
]

const octopus = (): Array<Part> => [
  ball(RED.back, [0.33, 0, 0], [0.17, 0.125, 0.12]),
  ball(RED.back, [0.14, 0, 0], [0.09, 0.09, 0.085]),
  ...SIDES.flatMap((side) => [
    ball('#f6e3b4', [0.15, 0.04, side * 0.075], [0.026, 0.026, 0.018]),
    ball(BLACK, [0.15, 0.04, side * 0.09], [0.016, 0.006, 0.008]),
    ...[0.35, 1.05, 1.9, 2.75].map((angle, index) => {
      const [y, z] = [Math.cos(angle), Math.sin(angle) * side]
      const curl = index % 2 ? 1 : -1
      return arm(
        index % 2 ? RED.dark : RED.back,
        [
          [0.12, y * 0.04, z * 0.04],
          [-0.08, y * 0.16, z * 0.14],
          [-0.28, y * 0.13 + curl * 0.03, z * 0.12],
          [-0.42, y * 0.2 - curl * 0.02, z * 0.16],
          [-0.49, y * 0.2 + curl * 0.03, z * 0.17],
          [-0.46, y * 0.2 + curl * 0.09, z * 0.18],
          [-0.4, y * 0.2 + curl * 0.08, z * 0.18],
        ],
        0.032,
      )
    }),
  ]),
]

const SHAPES: Record<StrayId, () => Array<Part>> = { lobster, shrimp, octopus }
export const isStray = (id: CatchId): id is StrayId => Object.hasOwn(SHAPES, id)

const made = new Map<StrayId, ReadonlyArray<Part>>()
export function strayParts(id: StrayId) {
  const parts = made.get(id) ?? SHAPES[id]()
  made.set(id, parts)
  return parts
}
