import { MIDDLE } from '../features/heidepark/layout.ts'

type Vector = readonly [x: number, y: number, z: number]
export type Spot = { x: number; y: number }
export type Size = { width: number; height: number }
export type Area = Size & {
  name: 'town' | 'park'
  middle: { x: number; z: number }
}

export const TOWN: Area = {
  name: 'town',
  middle: { x: -265, z: 60 },
  width: 7680,
  height: 4096,
}
export const PARK: Area = {
  name: 'park',
  middle: { x: MIDDLE.x + 34, z: MIDDLE.z - 22 },
  width: 3840,
  height: 2048,
}

export const DOTS_PER_METRE = 6
const CAMERA_AWAY_M = 8_000

const dot = (one: Vector, two: Vector) =>
  one[0] * two[0] + one[1] * two[1] + one[2] * two[2]
const cross = (one: Vector, two: Vector): Vector => [
  one[1] * two[2] - one[2] * two[1],
  one[2] * two[0] - one[0] * two[2],
  one[0] * two[1] - one[1] * two[0],
]
const unit = (of: Vector): Vector => {
  const length = Math.hypot(...of)
  return [of[0] / length, of[1] / length, of[2] / length]
}

const AHEAD = unit([60, -218, -223])
const RIGHT = unit(cross(AHEAD, [0, 1, 0]))
const UP = cross(RIGHT, AHEAD)

export function onPicture(area: Area, [x, y, z]: Vector): Spot {
  const from: Vector = [x - area.middle.x, y, z - area.middle.z]
  const scale =
    (CAMERA_AWAY_M * DOTS_PER_METRE) / (CAMERA_AWAY_M + dot(from, AHEAD))
  return {
    x: area.width / 2 + dot(from, RIGHT) * scale,
    y: area.height / 2 - dot(from, UP) * scale,
  }
}

export type View = { left: number; top: number; zoom: number }

const MOST_ZOOM = 1

export function keepInside(view: View, area: Area, size: Size): View {
  const zoom = Math.max(
    Math.min(MOST_ZOOM, view.zoom),
    size.width / area.width,
    size.height / area.height,
  )
  const within = (value: number, most: number) =>
    Math.max(0, Math.min(value, most))
  return {
    zoom,
    left: within(view.left, area.width - size.width / zoom),
    top: within(view.top, area.height - size.height / zoom),
  }
}

export const zoomAt = (view: View, zoom: number, at: Spot): View => ({
  zoom,
  left: view.left + at.x / view.zoom - at.x / zoom,
  top: view.top + at.y / view.zoom - at.y / zoom,
})

export const lookAt = (spot: Spot, zoom: number, at: Spot): View => ({
  zoom,
  left: spot.x - at.x / zoom,
  top: spot.y - at.y / zoom,
})

export const inView = (view: View, spot: Spot): Spot => ({
  x: (spot.x - view.left) * view.zoom,
  y: (spot.y - view.top) * view.zoom,
})
