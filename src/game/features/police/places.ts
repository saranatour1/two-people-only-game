/** Where the police and their customers are. Metres, like the maps themselves. */

const EAST = Math.PI / 2

/** Across the street from your own front door, which is practical. */
export const STATION = { x: 14.65, z: 57.65, turn: EAST }
export const AT_STATION = { x: 16.6, z: 57.6, turn: -EAST }

/** The hole in the street that nobody has worked on since spring. */
export const ROADWORKS = { x: 17.4, z: 44.4 }
export const CONES_LEFT = [
  { x: -1.35, z: 0.75 },
  { x: 0, z: 1.05 },
  { x: 1.35, z: 0.75 },
] as const

/** A power box, gray on all sides. Someone should do something about that. */
export const POWER_BOX = { x: 15.05, z: 63.4, turn: EAST }

/** Special offers beside the entrance, where nobody looks. */
export const SPECIAL_OFFERS = { x: -325, z: 228.7, turn: 3.024 }

/** Beside the bookshelf, where the whole room sees it. */
export const SPEAKER = { x: -3.48, z: -2.82 }
/** Cones at home, in a row along the wall behind the bowl. */
export const coneAt = (index: number) => ({ x: 6.7, z: -1.2 + index * 0.45 })

/** In front of the bars. */
export const IN_FRONT_OF_BARS = { x: 0.2, z: 2.75, turn: Math.PI }
export const HARMONICA = { x: -0.8, z: 1.35 }
/** The wall that gets the marks. */
export const TALLY_WALL = { x: -2.1, z: 0.5 }

/** Where the police wait on the landing, with room to squeeze past. */
export const onMat = (x: number) => [
  { x: x - 0.38, z: -0.3 },
  { x: x + 0.38, z: -0.3 },
]
