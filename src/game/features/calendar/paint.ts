import { RADIUS } from './ball'

/**
 * Draws the ball like everything else in the game: flat colors, an ink outline
 * and one hard shade. The paw prints on it show how it turns.
 */

type Vector = readonly [number, number, number]

/** The canvas is this wide on the page, and has more pixels than that. */
export const CANVAS_WIDTH_PX = 44
const SHARP = 4
export const PIXELS = CANVAS_WIDTH_PX * SHARP
const MIDDLE = PIXELS / 2
const SIZE = RADIUS * SHARP
const OUTLINE = 2.5 * SHARP

const INK = '#2a1e20'
const YELLOW = '#ffc93c'
const SHADE = 'rgb(190 104 20 / 0.45)'
const SHINE = 'rgb(255 255 255 / 0.75)'

const unit = ([x, y, z]: Vector): Vector => {
  const length = Math.hypot(x, y, z) || 1
  return [x / length, y / length, z / length]
}
const cross = (a: Vector, b: Vector): Vector => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
/** `along` one direction and `aside` in another, such as on a circle. */
const mix = (a: Vector, along: number, b: Vector, aside: number): Vector => [
  a[0] * along + b[0] * aside,
  a[1] * along + b[1] * aside,
  a[2] * along + b[2] * aside,
]

/** A paw from its middle: how far to the side and down, and how big. */
const PAW = [
  { x: 0, y: 0.16, size: 0.27 },
  { x: -0.38, y: -0.1, size: 0.13 },
  { x: -0.14, y: -0.33, size: 0.14 },
  { x: 0.14, y: -0.33, size: 0.14 },
  { x: 0.38, y: -0.1, size: 0.13 },
]
/** One faces you to begin with, and the others are as far apart as they can be. */
const PADS = (
  [
    [0, 0, 1],
    [0.94, 0, -0.33],
    [-0.47, 0.82, -0.33],
    [-0.47, -0.82, -0.33],
  ] as const
).flatMap((middle) => {
  const right = unit(cross([0.1, 1, 0], middle))
  const down = cross(middle, right)
  return PAW.map(({ x, y, size }) => ({
    size,
    middle: unit(mix(mix(middle, 1, right, x), 1, down, y)),
  }))
})

/** Gives back what draws the ball on `canvas` as it has turned. */
export function painter(canvas: HTMLCanvasElement) {
  const pen = canvas.getContext('2d')!
  let drawn: ReadonlyArray<number> | null = null
  const disc = (x: number, y: number, radius: number) => {
    pen.beginPath()
    pen.arc(MIDDLE + x * SIZE, MIDDLE + y * SIZE, radius, 0, Math.PI * 2)
  }

  return (turned: ReadonlyArray<number>) => {
    if (turned === drawn) return
    drawn = turned
    const facing = ([x, y, z]: Vector): Vector => [
      turned[0] * x + turned[1] * y + turned[2] * z,
      turned[3] * x + turned[4] * y + turned[5] * z,
      turned[6] * x + turned[7] * y + turned[8] * z,
    ]
    pen.clearRect(0, 0, PIXELS, PIXELS)
    pen.save()
    disc(0, 0, SIZE)
    pen.fillStyle = YELLOW
    pen.fill()
    pen.clip()

    pen.fillStyle = INK
    for (const { middle, size } of PADS) {
      const at = facing(middle)
      if (at[2] < -size) continue
      const side = unit([at[1], -at[0], 0.0001])
      const up = cross(at, side)
      pen.beginPath()
      for (let index = 0; index < 24; index++) {
        const angle = (index / 24) * Math.PI * 2
        const around = mix(side, Math.cos(angle), up, Math.sin(angle))
        const [x, y, z] = mix(at, Math.cos(size), around, Math.sin(size))
        // What is behind the edge ends at the edge.
        const out = z < 0 ? Math.hypot(x, y) || 1 : 1
        pen.lineTo(MIDDLE + (x / out) * SIZE, MIDDLE + (y / out) * SIZE)
      }
      pen.closePath()
      pen.fill()
    }

    // The light stays where it is, however the ball has turned.
    pen.beginPath()
    pen.rect(0, 0, PIXELS, PIXELS)
    pen.arc(
      MIDDLE - 0.24 * SIZE,
      MIDDLE - 0.28 * SIZE,
      SIZE * 1.02,
      0,
      Math.PI * 2,
      true,
    )
    pen.fillStyle = SHADE
    pen.fill()
    pen.beginPath()
    pen.ellipse(
      MIDDLE - 0.42 * SIZE,
      MIDDLE - 0.5 * SIZE,
      0.2 * SIZE,
      0.11 * SIZE,
      -0.7,
      0,
      Math.PI * 2,
    )
    pen.fillStyle = SHINE
    pen.fill()
    pen.restore()

    disc(0, 0, SIZE - OUTLINE / 2 + SHARP)
    pen.strokeStyle = INK
    pen.lineWidth = OUTLINE
    pen.stroke()
  }
}
