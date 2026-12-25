import { illness } from '../../../../convex/lib/death'
import type { Sinking } from '../../../../convex/lib/death'
import { serverNow } from '../../clock'

type Who = 'own' | 'partner'
export type Patient = {
  health: number
  tired: number
  sinking?: Sinking | null
}
export type Ill = { share: number; kind: 'belly' | 'tired' }

const patients: Record<Who, Patient | undefined> = {
  own: undefined,
  partner: undefined,
}
const shown = {
  own: { share: 0, at: 0 },
  partner: { share: 0, at: 0 },
}
const CREEPS = 0.7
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

export function illNow(who: Who): Ill {
  const now = performance.now()
  const is = shown[who]
  const patient = patients[who]
  const seconds = (now - is.at) / 1_000
  is.at = now
  const goal = patient ? illness(patient, serverNow()) : 0
  is.share += (goal - is.share) * (1 - Math.exp(-CREEPS * seconds))
  if (!(is.share >= 0.002)) is.share = 0
  return { share: is.share, kind: patient ? kindOf(patient) : 'belly' }
}

export const illPace = () => 1 - (1 - SLOWEST_PACE_SHARE) * illNow('own').share
