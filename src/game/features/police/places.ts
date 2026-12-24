const EAST = Math.PI / 2

export const STATION = { x: 14.65, z: 57.65, turn: EAST }
export const AT_STATION = { x: 16.6, z: 57.6, turn: -EAST }

export const ROADWORKS = { x: 17.4, z: 44.4 }
export const CONES_LEFT = [
  { x: -1.35, z: 0.75 },
  { x: 0, z: 1.05 },
  { x: 1.35, z: 0.75 },
] as const

export const POWER_BOX = { x: 15.05, z: 63.4, turn: EAST }

export const SPECIAL_OFFERS = { x: -325, z: 228.7, turn: 3.024 }

export const SPEAKER = { x: -3.48, z: -2.82 }
export const coneAt = (index: number) => ({ x: 6.7, z: -1.2 + index * 0.45 })

export const IN_FRONT_OF_BARS = { x: 0.2, z: 2.75, turn: Math.PI }
export const HARMONICA = { x: -0.8, z: 1.35 }
export const TALLY_WALL = { x: -2.1, z: 0.5 }

export const onMat = (x: number) => [
  { x: x - 0.38, z: -0.3 },
  { x: x + 0.38, z: -0.3 },
]
