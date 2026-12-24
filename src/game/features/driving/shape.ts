import { Builder, tint } from '../../outdoors/builder'
import type { Tint, Vec } from '../../outdoors/builder'
import { bent, wide } from '../../outdoors/car'
import { AXLES } from './drive'

/** The openings for the wheels: how high their middle is, and how wide they are. */
export const WHEEL_ARCH = { up: 0.34, radius: 0.385 }
/** How far from the middle of the car they end, inside. */
const WHEEL_WELL_END = 0.52
const LOW = 0.2

const PAINT = tint('#7fb8ac')
const CREAM = tint('#e9dcc0')
const DARK = tint('#1a1b1d')
const CHROME = tint('#c9ced0')

/** Height of the outline from nose to tail, with the roof folded away. */
const TOP_OUTLINE: ReadonlyArray<readonly [number, number]> = [
  [2.12, 0.58],
  [2.09, 0.7],
  [2, 0.79],
  [1.8, 0.85],
  [1.45, 0.9],
  [1.1, 0.935],
  [0.86, 0.955],
  [0.3, 0.955],
  [-0.4, 0.955],
  [-1, 0.96],
  [-1.3, 0.96],
  [-1.6, 0.94],
  [-1.85, 0.9],
  [-2, 0.83],
  [-2.08, 0.73],
  [-2.1, 0.58],
]
/** From the windscreen to the folded roof, the car is open. */
const OPEN_TOP = { front: 0.86, back: -1 }
const MIDDLE = (OPEN_TOP.front + OPEN_TOP.back) / 2
const LENGTH = OPEN_TOP.front - OPEN_TOP.back

/** The painted steel of an old convertible, open at the top. */
export function bodyShape() {
  const sections = TOP_OUTLINE.map(([z, top]) => {
    const w = wide(z)
    const low = Math.abs(z) > 1.95 ? 0.27 : 0.2
    return [
      [w - 0.1, low],
      [w - 0.02, low + 0.1],
      [w, 0.5],
      [w - 0.012, Math.min(0.72, top - 0.07)],
      [w - 0.04, top - 0.03],
      [w - 0.085, top],
      [w * 0.62, top + 0.022],
      [w * 0.3, top + 0.036],
      [0, top + 0.04],
    ].map(([x, y]): Vec => [x, y, z])
  })
  return bent(sections, (station, row) => {
    if (row === 0) return DARK
    const z = (TOP_OUTLINE[station][0] + TOP_OUTLINE[station + 1][0]) / 2
    const isOpen = z < OPEN_TOP.front && z > OPEN_TOP.back
    return isOpen && row >= 5 ? null : PAINT
  })
}

/** The rest of the painted steel. */
export function panelShape() {
  const into = new Builder()
  into.box([0, 0.9, OPEN_TOP.front - 0.14], [1.58, 0.075, 0.32], 0, PAINT)
  // The skin is open at both ends, so close them behind the bumpers.
  for (const z of [2.08, -2.06])
    into.box([0, 0.24, z], [1.42, 0.36, 0.05], 0, PAINT)
  return into.geometry()
}

/** A round plate that faces ahead. */
function disc(into: Builder, at: Vec, radius: number, paint: Tint) {
  const corners = Array.from({ length: 20 }, (_, step): Vec => {
    const angle = (step / 20) * Math.PI * 2
    return [
      at[0] + Math.cos(angle) * radius,
      at[1] + Math.sin(angle) * radius,
      at[2],
    ]
  })
  into.face(corners, paint)
}

/** Where the headlights are, in metres from the middle. */
export const HEADLIGHTS = { aside: 0.58, y: 0.63, z: 2.135 }

/** The glass of the lights, in front and at the back. */
export function lampShapes() {
  const front = new Builder()
  const back = new Builder()
  const { aside, y, z } = HEADLIGHTS
  for (const side of [-1, 1]) {
    disc(front, [side * aside, y, z], 0.11, tint('#fff6dc'))
    back.box([side * 0.62, 0.585, -2.1], [0.1, 0.15, 0.06], 0, tint('#a3150f'))
  }
  return { front: front.geometry(), back: back.geometry() }
}

/** Everything that is not painted steel or a light: seats, dashboard, lights and frame. */
export function trimShape() {
  const into = new Builder()
  into.box([0, 0.19, 0], [WHEEL_WELL_END * 2, 0.1, 4], 0, DARK)
  // As wide as the car between the wheels.
  const [first, last] = [AXLES.back + 0.42, AXLES.front - 0.42]
  into.box([0, 0.19, (first + last) / 2], [1.5, 0.1, last - first], 0, DARK)
  // The cabin.
  into.box([0, 0.26, 0], [1.6, 0.04, 1.66], 0, tint('#4b4038'))
  // Narrow at the bottom, where the back wheels are.
  into.box(
    [0, 0.3, OPEN_TOP.back + 0.03],
    [WHEEL_WELL_END * 2, 0.3, 0.06],
    0,
    CREAM,
  )
  into.box([0, 0.65, OPEN_TOP.back + 0.03], [1.56, 0.31, 0.06], 0, CREAM)
  into.box([0, 0.62, OPEN_TOP.front - 0.13], [1.56, 0.33, 0.26], 0, CREAM)
  into.box([0.36, 0.74, OPEN_TOP.front - 0.27], [0.34, 0.14, 0.03], 0, DARK)
  for (const side of [-1, 1]) {
    into.box([side * 0.765, 0.65, MIDDLE], [0.05, 0.315, LENGTH], 0, CREAM)
    into.box([side * 0.765, 0.28, 0], [0.05, 0.38, 1.66], 0, CREAM)
    into.box([side * 0.79, 0.945, MIDDLE], [0.075, 0.025, LENGTH], 0, CHROME)
    // A seat, with a back that leans.
    const x = side * 0.36
    into.box([x, 0.3, -0.12], [0.58, 0.17, 0.62], 0, CREAM)
    into.box([x, 0.42, -0.53], [0.56, 0.42, 0.16], 0, CREAM)
    into.box([x, 0.8, -0.58], [0.5, 0.17, 0.13], 0, CREAM)
    into.bar([side * 0.74, 0.95, 0.88], [side * 0.64, 1.4, 0.56], 0.045, CHROME)
    // Lights, bumper horns, the gaps around the door and its handle.
    const { aside, y, z } = HEADLIGHTS
    disc(into, [side * aside, y, z - 0.01], 0.135, CHROME)
    into.box([side * 0.62, 0.56, -2.09], [0.13, 0.2, 0.06], 0, CHROME)
    into.box([side * 0.95, 0.95, 0.72], [0.17, 0.12, 0.05], 0, CHROME)
    into.box([side * 0.86, 0.96, 0.74], [0.16, 0.025, 0.03], 0, CHROME)
    for (const z of [0.78, -0.55])
      into.box([side * 0.868, 0.36, z], [0.012, 0.55, 0.012], 0, DARK)
    into.box([side * 0.88, 0.76, -0.38], [0.025, 0.025, 0.17], 0, CHROME)
    into.box([side * 0.874, 0.46, 0], [0.012, 0.03, 2], 0, CHROME)
    for (const z of [AXLES.front, AXLES.back]) {
      // Dark inside: a round wall behind the wheel, and a roof over it.
      const around = (step: number, x: number): Vec => {
        const angle = (step / 24) * Math.PI * 2 * side
        const { up, radius } = WHEEL_ARCH
        return [
          side * x,
          // No further down than the floor of the car.
          Math.max(LOW, up - Math.cos(angle) * (radius + 0.004)),
          z + Math.sin(angle) * (radius + 0.004),
        ]
      }
      // From behind the wheel over the top of it to its front.
      const steps = Array.from({ length: 17 }, (_, step) => step + 4)
      into.facing(
        [side, 0, 0],
        steps.map((step) => around(step, WHEEL_WELL_END)),
        DARK,
      )
      const out = wide(z) - 0.012
      for (const step of steps.slice(0, -1)) {
        const [, y, ahead] = around(step + 0.5, WHEEL_WELL_END)
        into.facing(
          [0, WHEEL_ARCH.up - y, z - ahead],
          [
            around(step, WHEEL_WELL_END),
            around(step, out),
            around(step + 1, out),
            around(step + 1, WHEEL_WELL_END),
          ],
          DARK,
        )
      }
    }
  }
  into.bar([-0.64, 1.4, 0.56], [0.64, 1.4, 0.56], 0.045, CHROME)
  // The roof, folded up behind the seats.
  into.box([0, 0.95, -1.15], [1.44, 0.1, 0.36], 0, CREAM)
  into.box([0, 1.04, -1.15], [1.34, 0.05, 0.27], 0, CREAM)
  for (const z of [2.13, -2.11])
    into.box([0, 0.36, z], [1.55, 0.09, 0.09], 0, CHROME)
  into.box([0, 0.5, 2.1], [0.72, 0.16, 0.05], 0, DARK)
  for (let i = -3; i <= 3; i++)
    into.box([i * 0.1, 0.51, 2.12], [0.02, 0.14, 0.04], 0, CHROME)
  return into.geometry()
}
