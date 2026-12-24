/** The front of the registry office, in metres like the map. */
export const REGISTRY_FRONT = { x: -5.5, z: 55, turn: 0.01 }
/** A tub of flowers on either side of the door, measured from the middle. */
export const FLOWERS = [
  { x: -1.45, z: 0.55 },
  { x: 1.45, z: 0.55 },
] as const
/** The front is as good as straight, so nothing has to be turned. */
export const BLOCKS = FLOWERS.map((at) => ({
  x: REGISTRY_FRONT.x + at.x,
  z: REGISTRY_FRONT.z + at.z,
  w: 0.5,
  d: 0.5,
}))
