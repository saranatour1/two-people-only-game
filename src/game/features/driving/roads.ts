import type { Texture } from 'three'
import { DETAIL } from '../../outdoors/town'
import { AXLES, FASTEST, fromCar } from './drive'
import type { Moving } from './drive'

/** Pixels along one side: a metre is enough to know what a wheel is on. */
const SIDE = DETAIL.span

let streets: Uint8Array | null = null

/** Reads off the picture that the ground is drawn from where the asphalt is. */
export function readStreets({ image }: Texture) {
  if (streets) return
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIDE
  const pen = canvas.getContext('2d', { willReadFrequently: true })
  if (!pen) return
  pen.drawImage(image as CanvasImageSource, 0, 0, SIDE, SIDE)
  const { data } = pen.getImageData(0, 0, SIDE, SIDE)
  // Red stands for asphalt there. See ground.tsx.
  streets = Uint8Array.from({ length: SIDE * SIDE }, (_, at) =>
    data[at * 4] > 110 ? 1 : 0,
  )
}

function isStreet(x: number, z: number) {
  const column = Math.floor(x - DETAIL.x + SIDE / 2)
  const row = Math.floor(z - DETAIL.z + SIDE / 2)
  if (column < 0 || column >= SIDE || row < 0 || row >= SIDE) return false
  // Until the picture is there, all of it is street.
  return !streets || streets[row * SIDE + column] === 1
}

const WHEELS = [AXLES.front, AXLES.back].flatMap((ahead) =>
  [-0.75, 0.75].map((left) => [left, ahead] as const),
)
/** How fast a car can go where it is. Every wheel beside the street slows it. */
export function limitFor(car: Moving) {
  const on = WHEELS.filter(([left, ahead]) => {
    const { x, z } = fromCar(car, left, ahead)
    return isStreet(x, z)
  }).length
  const { street, beside } = FASTEST
  return beside + ((street - beside) * on) / WHEELS.length
}
