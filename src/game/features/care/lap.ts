import { findPetLook } from '../../../../convex/lib/petLooks.ts'
import type { Seat } from '../../world/seats'

/** These lie across the sofa instead, with their front on your lap. */
const TOO_BIG: ReadonlyArray<string> = [
  'golden-retriever',
  'labrador',
  'german-shepherd',
  'husky',
  'mixed-breed',
]

/** The middle of the sofa, along its length. */
const SOFA_Z = 2.3

/**
 * Where a pet lies when it is on the lap of whoever sits here, or null if there
 * is no room for it.
 */
export function lapOf(seat: Seat | null, look: string) {
  if (!seat || seat.pose !== 'sit' || seat.place !== 'flat') return null
  const ahead = { x: Math.sin(seat.turn), z: Math.cos(seat.turn) }
  if (TOO_BIG.includes(findPetLook(look).body)) {
    if (seat.group !== 'sofa') return null
    // From the other half of the sofa towards you. Your partner has the rest.
    const side = Math.sign(seat.z - SOFA_Z)
    return {
      x: seat.x + 0.2,
      z: seat.z - side * 0.42,
      y: 0.56,
      turn: side > 0 ? 0 : Math.PI,
    }
  }
  // Across your legs, with as much of it to the left as to the right.
  const turn = seat.turn + 1.25
  return {
    x: seat.x + ahead.x * 0.27 - Math.sin(turn) * 0.1,
    z: seat.z + ahead.z * 0.27 - Math.cos(turn) * 0.1,
    y: 0.58,
    turn,
  }
}
