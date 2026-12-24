import { findPetLook, isBig } from '../../../../convex/lib/petLooks.ts'
import type { Seat } from '../../world/seats'
import { DINING } from '../kitchen/places.ts'

/** How high a pet lies on somebody, if the seat does not lift them. */
const LAP_HEIGHT_M = 0.5
/** The middle of the sofa, along its length. */
const SOFA_MIDDLE_Z = 2.3

/**
 * Where a pet lies when it is on the lap of whoever sits here, or null if there
 * is no room for it.
 */
export function lapOf(seat: Seat | null, look: string) {
  if (!seat || seat.pose !== 'sit' || seat.place !== 'flat') return null
  // Its head would be in the table.
  if (seat.group === DINING) return null
  const ahead = { x: Math.sin(seat.turn), z: Math.cos(seat.turn) }
  if (isBig(look)) {
    if (seat.group !== 'sofa') return null
    // From the other half of the sofa towards you. Your partner has the rest.
    const side = Math.sign(seat.z - SOFA_MIDDLE_Z)
    return {
      x: seat.x + 0.32,
      z: seat.z - side * 0.54,
      y: LAP_HEIGHT_M + seat.y,
      turn: side > 0 ? 0 : Math.PI,
      // Past everybody's feet, and up between the two of you.
      foot: { x: seat.x + 0.67, z: SOFA_MIDDLE_Z },
    }
  }
  // Across your legs, with as much of it to the left as to the right. Curled up,
  // its face and its tail are away from you.
  const turn = seat.turn - 1.25
  return {
    x: seat.x + ahead.x * 0.37 - Math.sin(turn) * 0.02,
    z: seat.z + ahead.z * 0.37 - Math.cos(turn) * 0.02,
    y: LAP_HEIGHT_M + seat.y,
    turn,
    // It jumps over your knees, and not through your shins.
    foot: { x: seat.x + ahead.x * 0.85, z: seat.z + ahead.z * 0.85 },
  }
}

/** Hands go where its back is. */
const STROKES = {
  cat: 'sit-stroke-high',
  dachshund: 'sit-stroke-low',
  sphynx: 'sit-stroke-low',
} as const

/** How you hold it there. */
export function holdOf(seat: Seat, look: string) {
  if (isBig(look))
    return seat.z > SOFA_MIDDLE_Z ? 'sit-hold-left' : 'sit-hold-right'
  const { body } = findPetLook(look)
  return body in STROKES ? STROKES[body as keyof typeof STROKES] : 'sit-stroke'
}
