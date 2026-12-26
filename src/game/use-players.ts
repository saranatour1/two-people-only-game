import { useQuery } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { api } from '~/lib/api'
import { doing } from '../../convex/lib/doing'
import { defaultLook } from '../../convex/lib/look'
import type { Look } from '../../convex/lib/look'
import type { State } from './features/feature'
import type { Going, Spot } from './steps'
import type { Place } from './world/levels'

type Person = FunctionReturnType<typeof api.town.people>[number]

export type Player = {
  id: string
  name: string
  look: Look
  second: boolean
  job: string | null
  doing: State
  isUp: boolean
  place: Place | null
  step: { spot: Spot; going: Going | null } | null
}

const stateOf = ({ job, ...times }: Person, now: number) =>
  doing({ ...times, shiftEndsAt: job === null ? null : now + 1 }, now)

export function usePlayers(
  isInTown: boolean,
  isOnMap: boolean,
  now: number,
): ReadonlyArray<Player> | undefined {
  const people = useQuery(api.town.people, isInTown || isOnMap ? {} : 'skip')
  const isAlone = !people?.length
  const steps = useQuery(api.town.steps, isAlone ? 'skip' : {})
  const indoors = useQuery(api.town.indoors, isAlone || !isOnMap ? 'skip' : {})
  const stepOf = new Map(steps?.map((one) => [one.userId, one]))
  const placeOf = new Map(indoors?.map((one) => [one.userId, one.place]))
  const elsewhere = steps && indoors ? 'flat' : null
  return people?.map((person) => {
    const step = stepOf.get(person.userId) ?? null
    return {
      id: `${person.householdId}-${person.resident}`,
      name: person.name,
      look: person.look ?? defaultLook(person.resident ? 1 : 0),
      second: person.resident === 1,
      job: person.job,
      doing: stateOf(person, now),
      isUp: person.isUp,
      place: step ? step.spot.place : (placeOf.get(person.userId) ?? elsewhere),
      step,
    }
  })
}
