export const REGISTRY_FRONT = { x: -5.5, z: 55, turn: 0.01 }
export const FLOWERS = [
  { x: -1.45, z: 0.55 },
  { x: 1.45, z: 0.55 },
] as const
export const BLOCKS = FLOWERS.map((at) => ({
  x: REGISTRY_FRONT.x + at.x,
  z: REGISTRY_FRONT.z + at.z,
  w: 0.5,
  d: 0.5,
}))
