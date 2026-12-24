import type { Texture } from 'three'
import { DETAILED_PART } from '../../outdoors/town'
import { AXLES, TOP_SPEEDS, fromCar } from './drive'
import type { Moving } from './drive'

/** Pixels along one side: a metre is enough to know what a wheel is on. */
const PICTURE_SIDE_PX = DETAILED_PART.span

export type Surface = keyof typeof TOP_SPEEDS
const SURFACES: ReadonlyArray<Surface> = ['street', 'paved', 'beside']
let streets: Uint8Array | null = null

/** Reads off the picture that the ground is drawn from what is where. */
export function readStreets({ image }: Texture) {
  if (streets) return
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = PICTURE_SIDE_PX
  const pen = canvas.getContext('2d', { willReadFrequently: true })
  if (!pen) return
  pen.drawImage(
    image as CanvasImageSource,
    0,
    0,
    PICTURE_SIDE_PX,
    PICTURE_SIDE_PX,
  )
  const { data } = pen.getImageData(0, 0, PICTURE_SIDE_PX, PICTURE_SIDE_PX)
  // Red stands for asphalt there, and blue for grass. See ground.tsx.
  streets = Uint8Array.from(
    { length: PICTURE_SIDE_PX * PICTURE_SIDE_PX },
    (_, at) => {
      const [red, , blue] = data.subarray(at * 4, at * 4 + 3)
      return red > 110 ? 0 : blue > 127 ? 2 : 1
    },
  )
}

/** What the ground is made of there. */
export function surfaceAt(x: number, z: number): Surface {
  const column = Math.floor(x - DETAILED_PART.x + PICTURE_SIDE_PX / 2)
  const row = Math.floor(z - DETAILED_PART.z + PICTURE_SIDE_PX / 2)
  if (
    column < 0 ||
    column >= PICTURE_SIDE_PX ||
    row < 0 ||
    row >= PICTURE_SIDE_PX
  )
    return 'beside'
  // Until the picture is there, all of it is street.
  return streets ? SURFACES[streets[row * PICTURE_SIDE_PX + column]] : 'street'
}

/** Whether `surfaceAt` is more than a guess yet. */
export const knowsStreets = () => streets !== null

const ROUGH = { street: 0.15, paved: 0.6, beside: 1 }
/** How uneven the ground is there, from 0 to 1. */
export const roughAt = ({ x, z }: { x: number; z: number }) =>
  ROUGH[surfaceAt(x, z)]

const WHEELS = [AXLES.front, AXLES.back].flatMap((ahead) =>
  [-0.75, 0.75].map((left) => [left, ahead] as const),
)
/** How fast a car can go where it is. Every wheel beside the street slows it. */
export function limitFor(car: Moving) {
  const limits = WHEELS.map(([left, ahead]) => {
    const { x, z } = fromCar(car, left, ahead)
    return TOP_SPEEDS[surfaceAt(x, z)]
  })
  return limits.reduce((sum, limit) => sum + limit, 0) / WHEELS.length
}
