import { illness } from '../../../../convex/lib/death'
import type { Sinking } from '../../../../convex/lib/death'
import { serverNow } from '../../clock'

/**
 * How ill the two of you look right now. Read on every frame, so it lives
 * outside React, like `walker`.
 */
type Who = 'own' | 'partner'
export type Patient = {
  health: number
  /** From 0 to 2, see `tiredness`. */
  tired: number
  sinking?: Sinking | null
}
/** Somebody ill holds their belly, and somebody tired nods off. */
export type Ill = { share: number; kind: 'belly' | 'tired' }

const patients: Record<Who, Patient | undefined> = {
  own: undefined,
  partner: undefined,
}
/** What the screen shows, which takes a few seconds to catch up. */
const shown = {
  own: { share: 0, at: 0 },
  partner: { share: 0, at: 0 },
}
const CREEPS = 0.7
/** What is left of your pace when your legs are about to give in. */
const SLOWEST_PACE_SHARE = 0.35

export function setPatient(who: Who, patient: Patient | undefined) {
  patients[who] = patient
}

const kindOf = ({ health, tired, sinking }: Patient): Ill['kind'] =>
  sinking
    ? sinking.cause === 'sleepless'
      ? 'tired'
      : 'belly'
    : tired > 0 && health > 30
      ? 'tired'
      : 'belly'

/** From 0 for well to 1, and what it is. It creeps up on you. */
export function illNow(who: Who): Ill {
  const now = performance.now()
  const is = shown[who]
  const patient = patients[who]
  const seconds = (now - is.at) / 1_000
  is.at = now
  const goal = patient ? illness(patient, serverNow()) : 0
  is.share += (goal - is.share) * (1 - Math.exp(-CREEPS * seconds))
  if (is.share < 0.002) is.share = 0
  return { share: is.share, kind: patient ? kindOf(patient) : 'belly' }
}

/** What is left of your pace. */
export const illPace = () => 1 - (1 - SLOWEST_PACE_SHARE) * illNow('own').share
