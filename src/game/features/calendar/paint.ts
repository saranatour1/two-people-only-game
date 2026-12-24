import { RADIUS } from './ball'

/**
 * Draws the ball: black rubber with a seam and two yellow dots, lit from the
 * upper left like the paper it lies on.
 */

type Vector = readonly [number, number, number]

/** The canvas is this wide on the page, and has more pixels than that. */
const BOX = 44
const SHARP = 4
export const PIXELS = BOX * SHARP
const MIDDLE = PIXELS / 2
const SIZE = RADIUS * SHARP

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
const clamp = (value: number) => Math.min(1, Math.max(0, value))

const LIGHT = unit([-0.5, -0.5, 0.76])
const SEAM_ACROSS = unit([0.75, -0.6, 0.28])
const SEAM_FROM = unit([0.6, 0.75, 0])
const SEAM_TO = cross(SEAM_ACROSS, SEAM_FROM)
/** The dark groove, and the light on its edge. */
const GROOVE = [
  { off: 0.45 * SHARP, color: 'rgba(0,0,0,0.5)' },
  { off: -0.3 * SHARP, color: 'rgba(255,255,255,0.27)' },
]
const BETWEEN_DOTS = unit([-0.46, 0.3, 0.83])
const DOTS_LIE = unit([0.5, 0.83, 0.02])
const DOTS = [0.21, -0.21].map((aside) =>
  unit(mix(BETWEEN_DOTS, 1, DOTS_LIE, aside)),
)
const DOT = 0.125

/** Light that reaches a little around the edge. */
const lit = (x: number, y: number, z: number) =>
  clamp((x * LIGHT[0] + y * LIGHT[1] + z * LIGHT[2] + 0.28) / 1.28)

/** The rubber, which looks the same however the ball has turned. */
function makeRubber() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = PIXELS
  const pen = canvas.getContext('2d')!
  const image = pen.createImageData(PIXELS, PIXELS)
  const half = unit([LIGHT[0], LIGHT[1], LIGHT[2] + 1])
  for (let row = 0; row < PIXELS; row++)
    for (let column = 0; column < PIXELS; column++) {
      const u = (column + 0.5 - MIDDLE) / SIZE
      const v = (row + 0.5 - MIDDLE) / SIZE
      const out = Math.hypot(u, v)
      const cover = clamp((1 - out) * SIZE + 0.5)
      if (cover <= 0) continue
      const x = u / Math.max(1, out)
      const y = v / Math.max(1, out)
      const z = Math.sqrt(Math.max(0, 1 - x * x - y * y))
      const sheen = Math.max(0, x * half[0] + y * half[1] + z * half[2]) ** 9
      const rim = (1 - z) ** 3
      const grain = (((column * 73856093) ^ (row * 19349663)) >>> 0) % 7
      const grey =
        13 +
        52 * lit(x, y, z) ** 1.35 +
        20 * sheen +
        20 * rim +
        (grain - 3) * 0.5
      image.data.set(
        [grey, grey, grey * 1.03 + 1, cover * 255],
        (row * PIXELS + column) * 4,
      )
    }
  pen.putImageData(image, 0, 0)
  return canvas
}

/** Gives back what draws the ball on `canvas` as it has turned. */
export function painter(canvas: HTMLCanvasElement) {
  const pen = canvas.getContext('2d')!
  const rubber = makeRubber()
  let drawn: ReadonlyArray<number> | null = null

  return (turned: ReadonlyArray<number>) => {
    if (turned === drawn) return
    drawn = turned
    const facing = ([x, y, z]: Vector): Vector => [
      turned[0] * x + turned[1] * y + turned[2] * z,
      turned[3] * x + turned[4] * y + turned[5] * z,
      turned[6] * x + turned[7] * y + turned[8] * z,
    ]
    pen.clearRect(0, 0, PIXELS, PIXELS)
    pen.drawImage(rubber, 0, 0)
    pen.save()
    pen.beginPath()
    pen.arc(MIDDLE, MIDDLE, SIZE - 0.5, 0, Math.PI * 2)
    pen.clip()

    pen.lineWidth = 0.55 * SHARP
    for (const { off, color } of GROOVE) {
      pen.beginPath()
      let isDown = false
      for (let index = 0; index <= 72; index++) {
        const angle = (index / 72) * Math.PI * 2
        const [x, y, z] = facing(
          mix(SEAM_FROM, Math.cos(angle), SEAM_TO, Math.sin(angle)),
        )
        // Around the back.
        if (z < 0.02) {
          isDown = false
          continue
        }
        const to = [
          MIDDLE + x * SIZE + off * 0.7,
          MIDDLE + y * SIZE + off * 0.7,
        ] as const
        if (isDown) pen.lineTo(...to)
        else pen.moveTo(...to)
        isDown = true
      }
      pen.strokeStyle = color
      pen.stroke()
    }

    for (const dot of DOTS) {
      const middle = facing(dot)
      if (middle[2] < -DOT) continue
      const side = unit([middle[1], -middle[0], 0.0001])
      const up = cross(middle, side)
      pen.beginPath()
      for (let index = 0; index < 24; index++) {
        const angle = (index / 24) * Math.PI * 2
        const around = mix(side, Math.cos(angle), up, Math.sin(angle))
        const [x, y, z] = mix(middle, Math.cos(DOT), around, Math.sin(DOT))
        // What is behind the edge ends at the edge.
        const out = z < 0 ? Math.hypot(x, y) || 1 : 1
        pen.lineTo(MIDDLE + (x / out) * SIZE, MIDDLE + (y / out) * SIZE)
      }
      pen.closePath()
      const light =
        0.42 + 0.58 * lit(middle[0], middle[1], Math.max(0, middle[2]))
      const [red, green, blue] = [246, 204, 22].map((one) =>
        Math.round(one * light),
      )
      pen.fillStyle = `rgb(${red},${green},${blue})`
      pen.fill()
    }
    pen.restore()
  }
}
