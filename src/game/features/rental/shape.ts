import {
  BufferAttribute,
  Color,
  CylinderGeometry,
  Euler,
  Matrix4,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  CatmullRomCurve3,
  Vector3,
} from 'three'
import type { BufferGeometry } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Kind } from '../../../../convex/lib/rental'

type Vec = readonly [left: number, up: number, ahead: number]

/**
 * What something is made of, as the fourth number of its colour. The material
 * makes it shine from that.
 */
export const MATERIAL_CODES = { paint: 1, steel: 0.5, rubber: 0 }
type Look = { color: string; stuff: keyof typeof MATERIAL_CODES }

export const BRAND_COLOR = '#d0265f'
const PAINT: Look = { color: BRAND_COLOR, stuff: 'paint' }
const DARK: Look = { color: '#2a2c30', stuff: 'paint' }
const STEEL: Look = { color: '#c4c9cc', stuff: 'steel' }
const RUBBER: Look = { color: '#1a1b1d', stuff: 'rubber' }
const LAMP: Look = { color: '#f6f3e6', stuff: 'paint' }
const RED: Look = { color: '#9c1511', stuff: 'paint' }

/** Where things are on each of them, in metres from between its wheels. */
export type Frame = {
  wheel: number
  /** How far both axles are from the middle. */
  front: number
  back: number
  /** The steering axis: a point on it, and how far it leans back in radians. */
  head: Vec
  rake: number
  /** Where the hands are, measured on the left. */
  grip: Vec
  /** How high the soles are, and where the pedals go round, on a bike. */
  crank?: { at: Vec; long: number; side: number }
  lamp: Vec
  tail: Vec
}

export const FRAMES: Record<Kind, Frame> = {
  'e-bike': {
    wheel: 0.29,
    front: 0.53,
    back: -0.53,
    head: [0, 0.72, 0.41],
    rake: 0.3,
    grip: [0.245, 0.84, 0.23],
    crank: { at: [0, 0.27, 0.0], long: 0.115, side: 0.115 },
    lamp: [0, 0.72, 0.5],
    tail: [0, 0.6, -0.79],
  },
  'e-scooter': {
    wheel: 0.125,
    front: 0.47,
    back: -0.39,
    head: [0, 0.5, 0.385],
    rake: 0.2,
    grip: [0.215, 0.82, 0.3],
    lamp: [0, 0.69, 0.375],
    tail: [0, 0.24, -0.5],
  },
}

const color = new Color()
const place = new Matrix4()
const turnBy = new Euler()

/** Collects shapes with their colours, to be drawn as one. */
class Kit {
  private parts: Array<BufferGeometry> = []

  add(shape: BufferGeometry, look: Look, at: Vec = [0, 0, 0], turn?: Vec) {
    const plain = shape.index ? shape.toNonIndexed() : shape
    if (turn)
      plain.applyMatrix4(place.makeRotationFromEuler(turnBy.set(...turn)))
    plain.translate(...at)
    color.set(look.color)
    const count = plain.getAttribute('position').count
    const paint = new Float32Array(count * 4)
    for (let i = 0; i < count; i++)
      paint.set([color.r, color.g, color.b, MATERIAL_CODES[look.stuff]], i * 4)
    plain.setAttribute('color', new BufferAttribute(paint, 4))
    this.parts.push(plain)
    return this
  }

  /** A round pipe through some points, with soft bends. */
  pipe(points: ReadonlyArray<Vec>, radius: number, look: Look) {
    const path = new CatmullRomCurve3(
      points.map((point) => new Vector3(...point)),
      false,
      'catmullrom',
      0.35,
    )
    // Nobody sees how round a spoke is, and a straight pipe needs no steps.
    const steps = points.length === 2 ? 1 : (points.length - 1) * 8
    const isThin = radius < 0.008
    this.add(new TubeGeometry(path, steps, radius, isThin ? 6 : 12), look)
    const end = isThin ? ([6, 4] as const) : ([10, 8] as const)
    for (const point of [points[0], points[points.length - 1]])
      this.add(new SphereGeometry(radius, ...end), look, point)
    return this
  }

  box(at: Vec, size: Vec, look: Look, round = 0.012, turn?: Vec) {
    const least = Math.min(...size) / 2
    const [w, h, d] = size
    return this.add(
      new RoundedBoxGeometry(w, h, d, 3, Math.min(round, least * 0.98)),
      look,
      at,
      turn,
    )
  }

  ball(at: Vec, size: Vec, look: Look) {
    return this.add(new SphereGeometry(1, 20, 14).scale(...size), look, at)
  }

  /** A disc with its axis from left to right. */
  disc(at: Vec, radius: number, wide: number, look: Look) {
    return this.add(new CylinderGeometry(radius, radius, wide, 28), look, at, [
      0,
      0,
      Math.PI / 2,
    ])
  }

  hoop(at: Vec, radius: number, thick: number, look: Look, arc?: Arc) {
    const ring = new TorusGeometry(radius, thick, 10, 44, arc?.long)
    if (arc) ring.rotateZ(arc.from)
    return this.add(ring, look, at, [0, -Math.PI / 2, 0])
  }

  build() {
    return mergeGeometries(this.parts)
  }
}
/** Part of a circle, from straight ahead and going up, in radians. */
type Arc = { from: number; long: number }

function bikeWheel(isBack: boolean) {
  const kit = new Kit()
  const { wheel } = FRAMES['e-bike']
  kit
    .hoop([0, 0, 0], wheel - 0.024, 0.024, RUBBER)
    .hoop([0, 0, 0], wheel - 0.05, 0.012, STEEL)
    .disc([0, 0, 0], isBack ? 0.045 : 0.06, isBack ? 0.08 : 0.05, DARK)
  for (let spoke = 0; spoke < 14; spoke++) {
    const angle = (spoke / 14) * Math.PI * 2
    const far = wheel - 0.055
    const side = spoke % 2 ? 0.02 : -0.02
    kit.pipe(
      [
        [side, Math.sin(angle) * 0.04, Math.cos(angle) * 0.04],
        [0, Math.sin(angle + 0.12) * far, Math.cos(angle + 0.12) * far],
      ],
      0.0022,
      STEEL,
    )
  }
  return kit.build()
}

function bikeFrame() {
  const { wheel, back, crank, tail } = FRAMES['e-bike']
  const [, up, middle] = crank!.at
  const kit = new Kit()
  kit
    // One thick swan neck that you step through, with the battery in it.
    .pipe(
      [
        [0, 0.71, 0.4],
        [0, 0.52, 0.3],
        [0, 0.35, 0.13],
        [0, up + 0.02, middle],
      ],
      0.034,
      PAINT,
    )
    .pipe(
      [
        [0, 0.62, 0.435],
        [0, 0.79, 0.385],
      ],
      0.032,
      PAINT,
    )
    .pipe(
      [
        [0, up, middle],
        [0, 0.55, -0.16],
      ],
      0.026,
      PAINT,
    )
    .pipe(
      [
        [0, 0.52, -0.15],
        [0, 0.66, -0.21],
      ],
      0.015,
      STEEL,
    )
    .box([0, up + 0.01, middle], [0.095, 0.13, 0.17], DARK, 0.035)
    .disc([0.065, up, middle], 0.072, 0.008, STEEL)
    // The saddle.
    .ball([0, 0.67, -0.26], [0.105, 0.035, 0.1], RUBBER)
    .ball([0, 0.675, -0.17], [0.05, 0.028, 0.12], RUBBER)
  for (const side of [-1, 1])
    kit
      .pipe(
        [
          [side * 0.045, up, middle - 0.05],
          [side * 0.058, wheel, back],
        ],
        0.012,
        PAINT,
      )
      .pipe(
        [
          [side * 0.028, 0.5, -0.16],
          [side * 0.058, wheel, back],
        ],
        0.01,
        PAINT,
      )
      .pipe(
        [
          [side * 0.055, wheel, back - 0.02],
          [side * 0.06, 0.62, back - 0.13],
        ],
        0.007,
        STEEL,
      )
  // The guard over the wheel, its skirt with the name on it, and the carrier.
  for (const x of [-0.024, 0, 0.024])
    kit.hoop([x, wheel, back], wheel + 0.028, 0.013, PAINT, {
      from: 0.35,
      long: 2.75,
    })
  kit
    .box([0.066, 0.36, back + 0.02], [0.006, 0.2, 0.3], PAINT, 0.003)
    .box([-0.066, 0.36, back + 0.02], [0.006, 0.2, 0.3], PAINT, 0.003)
    .box([0, 0.635, back - 0.02], [0.13, 0.016, 0.34], DARK, 0.007)
    .box([0.085, 0.32, -0.26], [0.022, 0.06, 0.52], DARK, 0.011, [0.02, 0, 0])
    .box(tail, [0.07, 0.035, 0.022], RED, 0.01)
  return kit.build()
}

/** Everything that turns with the handlebars, but not the wheel. */
function bikeFork() {
  const { wheel, front, grip, lamp } = FRAMES['e-bike']
  const bar = grip[1]
  const kit = new Kit()
  for (const side of [-1, 1])
    kit
      .pipe(
        [
          [side * 0.045, 0.6, 0.44],
          [side * 0.05, wheel + 0.1, 0.5],
          [side * 0.05, wheel, front],
        ],
        0.014,
        PAINT,
      )
      .pipe(
        [
          [0, bar - 0.01, 0.34],
          [side * 0.09, bar + 0.015, 0.345],
          [side * 0.19, bar + 0.015, 0.3],
          [side * 0.215, bar + 0.01, 0.27],
        ],
        0.011,
        STEEL,
      )
      .pipe(
        [
          [side * 0.215, bar + 0.01, 0.27],
          [side * grip[0], grip[1], grip[2]],
          [side * 0.27, bar - 0.01, 0.18],
        ],
        0.0165,
        RUBBER,
      )
      .pipe(
        [
          [side * 0.19, bar + 0.01, 0.33],
          [side * 0.25, bar - 0.005, 0.27],
        ],
        0.0045,
        DARK,
      )
  for (const x of [-0.024, 0, 0.024])
    kit.hoop([x, wheel, front], wheel + 0.028, 0.013, PAINT, {
      from: 0.1,
      long: 2.2,
    })
  kit
    .box([0, 0.605, 0.44], [0.12, 0.035, 0.05], PAINT, 0.015)
    .pipe(
      [
        [0, 0.76, 0.395],
        [0, bar - 0.01, 0.345],
      ],
      0.016,
      STEEL,
    )
    // The little screen, the bell and the lamp.
    .box(
      [0, bar + 0.035, 0.32],
      [0.085, 0.018, 0.075],
      DARK,
      0.008,
      [0.35, 0, 0],
    )
    .ball([0.13, bar + 0.045, 0.33], [0.026, 0.022, 0.026], STEEL)
    .ball([lamp[0], lamp[1], lamp[2]], [0.034, 0.034, 0.03], LAMP)
  basket(kit)
  return kit.build()
}

/** A basket in front of the handlebars. What you carry goes in there. */
export const BASKET = {
  up: 0.77,
  ahead: 0.6,
  wide: 0.34,
  high: 0.19,
  deep: 0.25,
}
function basket(kit: Kit) {
  const { up, ahead, wide, high, deep } = BASKET
  kit.box([0, up, ahead], [wide - 0.04, 0.012, deep - 0.03], DARK, 0.005)
  for (const share of [0.12, 0.42, 0.7, 1]) {
    const [w, d] = [
      wide / 2 - 0.02 * (1 - share),
      deep / 2 - 0.015 * (1 - share),
    ]
    const y = up + high * share
    const thick = share === 1 ? 0.008 : 0.0045
    const corners: Array<Vec> = [
      [-w, y, ahead - d],
      [w, y, ahead - d],
      [w, y, ahead + d],
      [-w, y, ahead + d],
    ]
    corners.forEach((corner, index) =>
      kit.pipe([corner, corners[(index + 1) % 4]], thick, DARK),
    )
  }
  for (let i = 0; i < 6; i++) {
    const x = (i / 5 - 0.5) * wide
    for (const side of [-1, 1])
      kit.pipe(
        [
          [x * 0.9, up, ahead + (side * (deep - 0.03)) / 2],
          [x, up + high, ahead + (side * deep) / 2],
        ],
        0.0035,
        DARK,
      )
  }
  kit.pipe(
    [
      [0, up + 0.06, ahead - deep / 2],
      [0, 0.84, 0.38],
    ],
    0.012,
    DARK,
  )
}

/** Both arms and pedals. The pedals are drawn apart, because they stay level. */
function crankArms() {
  const { long, side } = FRAMES['e-bike'].crank!
  const kit = new Kit()
  for (const way of [-1, 1])
    kit.pipe(
      [
        [way * 0.058, 0, 0],
        [way * (side - 0.045), way * long, 0],
      ],
      0.0095,
      STEEL,
    )
  return kit.build()
}
const pedal = () =>
  new Kit().box([0, 0, 0], [0.085, 0.02, 0.07], RUBBER, 0.007).build()

function scooterWheel() {
  const { wheel } = FRAMES['e-scooter']
  const kit = new Kit()
    .hoop([0, 0, 0], wheel - 0.026, 0.026, RUBBER)
    .disc([0, 0, 0], wheel - 0.03, 0.036, DARK)
    .disc([0, 0, 0], 0.045, 0.052, STEEL)
  for (let hole = 0; hole < 5; hole++) {
    const angle = (hole / 5) * Math.PI * 2
    kit.disc(
      [0, Math.sin(angle) * 0.066, Math.cos(angle) * 0.066],
      0.012,
      0.041,
      STEEL,
    )
  }
  return kit.build()
}

/** How high the soles are on the deck of a scooter. */
export const DECK_HEIGHT_M = 0.158
function scooterFrame() {
  const { wheel, back, tail } = FRAMES['e-scooter']
  const kit = new Kit()
    .box([0, 0.115, -0.03], [0.17, 0.06, 0.56], DARK, 0.022)
    .box([0, 0.15, -0.03], [0.15, 0.012, 0.52], RUBBER, 0.005)
    .box([0, 0.112, -0.03], [0.178, 0.022, 0.5], PAINT, 0.01)
    // The neck up to the steering, and what holds the back wheel.
    .pipe(
      [
        [0, 0.125, 0.22],
        [0, 0.17, 0.32],
        [0, 0.29, 0.427],
      ],
      0.032,
      DARK,
    )
    .pipe(
      [
        [0, 0.23, 0.44],
        [0, 0.33, 0.42],
      ],
      0.034,
      PAINT,
    )
    .box(tail, [0.05, 0.026, 0.014], RED, 0.006)
  for (const side of [-1, 1])
    kit.box([side * 0.05, wheel, back + 0.07], [0.016, 0.034, 0.2], DARK, 0.008)
  for (const x of [-0.022, 0, 0.022])
    kit.hoop([x, wheel, back], wheel + 0.02, 0.012, PAINT, {
      from: 0.75,
      long: 2.1,
    })
  return kit.build()
}

function scooterFork() {
  const { wheel, front, grip, lamp } = FRAMES['e-scooter']
  const bar = grip[1]
  const kit = new Kit()
  for (const side of [-1, 1])
    kit
      .pipe(
        [
          [side * 0.04, 0.25, 0.436],
          [side * 0.045, wheel, front],
        ],
        0.013,
        DARK,
      )
      .pipe(
        [
          [0, bar + 0.005, 0.306],
          [side * 0.15, bar + 0.01, 0.305],
        ],
        0.0125,
        DARK,
      )
      .pipe(
        [
          [side * 0.145, bar + 0.01, 0.305],
          [side * grip[0], grip[1], grip[2]],
          [side * 0.265, bar - 0.005, 0.292],
        ],
        0.0175,
        RUBBER,
      )
      .pipe(
        [
          [side * 0.13, bar + 0.002, 0.33],
          [side * 0.21, bar - 0.01, 0.35],
        ],
        0.0045,
        STEEL,
      )
  for (const x of [-0.022, 0, 0.022])
    kit.hoop([x, wheel, front], wheel + 0.02, 0.011, PAINT, {
      from: 0.35,
      long: 2,
    })
  kit
    .box([0, 0.255, 0.436], [0.1, 0.03, 0.05], DARK, 0.012)
    // The stem is a thick one, with the battery in it.
    .pipe(
      [
        [0, 0.3, 0.427],
        [0, 0.56, 0.374],
        [0, bar - 0.07, 0.321],
      ],
      0.03,
      PAINT,
    )
    .pipe(
      [
        [0, bar - 0.09, 0.325],
        [0, bar + 0.005, 0.306],
      ],
      0.024,
      DARK,
    )
    .box(
      [0, bar + 0.035, 0.302],
      [0.075, 0.018, 0.095],
      DARK,
      0.008,
      [0.4, 0, 0],
    )
    .ball([0.11, bar + 0.035, 0.31], [0.02, 0.018, 0.02], STEEL)
    .ball([lamp[0], lamp[1], lamp[2] + 0.005], [0.026, 0.026, 0.022], LAMP)
  return kit.build()
}

/** A leg on the left, down while it stands. */
function kickstand(kind: Kind) {
  const [from, to]: [Vec, Vec] =
    kind === 'e-bike'
      ? [
          [0.05, 0.25, -0.12],
          [0.2, 0.0, -0.17],
        ]
      : [
          [0.07, 0.1, 0.08],
          [0.17, 0.0, 0.05],
        ]
  return new Kit()
    .pipe([from, to], 0.0085, STEEL)
    .box([to[0], to[1] + 0.008, to[2]], [0.035, 0.012, 0.035], RUBBER, 0.005)
    .build()
}

/** The pieces that move against each other. */
export type Pieces = {
  frame: BufferGeometry
  fork: BufferGeometry
  frontWheel: BufferGeometry
  backWheel: BufferGeometry
  stand: BufferGeometry
  crank?: BufferGeometry
  pedal?: BufferGeometry
  /** All of it in one, for those that nobody rides. */
  whole: BufferGeometry
}

function make(kind: Kind): Pieces {
  const isBike = kind === 'e-bike'
  const parts = {
    frame: isBike ? bikeFrame() : scooterFrame(),
    fork: isBike ? bikeFork() : scooterFork(),
    frontWheel: isBike ? bikeWheel(false) : scooterWheel(),
    backWheel: isBike ? bikeWheel(true) : scooterWheel(),
    stand: kickstand(kind),
    ...(isBike && { crank: crankArms(), pedal: pedal() }),
  }
  const { wheel, front, back, crank } = FRAMES[kind]
  const whole = [
    parts.frame.clone(),
    parts.fork.clone(),
    parts.frontWheel.clone().translate(0, wheel, front),
    parts.backWheel.clone().translate(0, wheel, back),
    parts.stand.clone(),
  ]
  if (crank && parts.crank && parts.pedal) {
    whole.push(parts.crank.clone().translate(...crank.at))
    for (const way of [-1, 1])
      whole.push(
        parts.pedal
          .clone()
          .translate(
            way * crank.side,
            crank.at[1] + way * crank.long,
            crank.at[2],
          ),
      )
  }
  return { ...parts, whole: mergeGeometries(whole) }
}

const made = new Map<Kind, Pieces>()
/** Built once, the first time that somebody comes to town. */
export function piecesOf(kind: Kind): Pieces {
  const known = made.get(kind) ?? make(kind)
  made.set(kind, known)
  return known
}
