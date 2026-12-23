/**
 * Where taxes happen. In town, `turn` faces the street. The Finanzamt of Soltau
 * is on Rühberg, which our piece of the town does not reach, so it has moved
 * into one of the public buildings that are there.
 */
export const OFFICE = { x: -214.7, z: 77.3, turn: Math.PI }
/** Its letterbox, on the wall to the right of the door. */
export const BOX_AT = 3.7

/** On the floor at the end of the bookshelf, where paper goes to rest. */
export const SHOEBOX = { x: -3.82, z: -2.52 }

/** The inspector, in the middle of everything. */
export const QUAST = { x: -3, z: -0.45, turn: 0.75 }

/** A few steps in front of the letterbox, looking at it. */
export const ARRIVE = {
  x: OFFICE.x - BOX_AT + 0.4,
  z: OFFICE.z - 2.6,
  turn: 0,
}

/** The tax return, as something to carry. */
export const ENVELOPE = 'tax-envelope'
