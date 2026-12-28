import { VISITS, atPark } from '../heidepark/visits.ts'
import { onFriday, whereabouts } from './routes.ts'
import type { Whereabouts } from './routes'

export type World = 'town' | 'park'

const OUTING_S = { every: 3_600, lasts: 2_160 }
export const VISITORS = Object.keys(VISITS)

export function worldOf(id: string, seconds: number): World {
  const turn = VISITORS.indexOf(id)
  if (turn < 0) return 'town'
  const shift = (turn / VISITORS.length) * OUTING_S.every
  const into = (seconds + shift) % OUTING_S.every
  if (into >= OUTING_S.lasts) return 'town'
  const start = seconds - into
  const isExpected = [0, 0.25, 0.5, 0.75, 1].some((share) =>
    onFriday(id, start + share * OUTING_S.lasts),
  )
  return isExpected ? 'town' : 'park'
}

export const placeIn = (
  world: World,
  id: string,
  seconds: number,
): Whereabouts | null =>
  world === 'park' ? atPark(id, seconds) : whereabouts(id, seconds)
