import { findPetLook, isBig } from '../../../../convex/lib/petLooks.ts'
import type { Seat } from '../../world/seats'
import { DINING } from '../kitchen/places.ts'

const LAP_HEIGHT_M = 0.5
const SOFA_MIDDLE_Z = 2.3

export function lapOf(seat: Seat | null, look: string) {
  if (!seat || seat.pose !== 'sit' || seat.place !== 'flat') return null
  if (seat.group === DINING) return null
  const ahead = { x: Math.sin(seat.turn), z: Math.cos(seat.turn) }
  if (isBig(look)) {
    if (seat.group !== 'sofa') return null
    const side = Math.sign(seat.z - SOFA_MIDDLE_Z)
    return {
      x: seat.x + 0.32,
      z: seat.z - side * 0.54,
      y: LAP_HEIGHT_M + seat.y,
      turn: side > 0 ? 0 : Math.PI,
      foot: { x: seat.x + 0.67, z: SOFA_MIDDLE_Z },
    }
  }
  const turn = seat.turn - 1.25
  return {
    x: seat.x + ahead.x * 0.37 - Math.sin(turn) * 0.02,
    z: seat.z + ahead.z * 0.37 - Math.cos(turn) * 0.02,
    y: LAP_HEIGHT_M + seat.y,
    turn,
    foot: { x: seat.x + ahead.x * 0.85, z: seat.z + ahead.z * 0.85 },
  }
}

const STROKES = {
  cat: 'sit-stroke-high',
  dachshund: 'sit-stroke-low',
  sphynx: 'sit-stroke-low',
} as const

export function holdOf(seat: Seat, look: string) {
  if (isBig(look))
    return seat.z > SOFA_MIDDLE_Z ? 'sit-hold-left' : 'sit-hold-right'
  const { body } = findPetLook(look)
  return body in STROKES ? STROKES[body as keyof typeof STROKES] : 'sit-stroke'
}
