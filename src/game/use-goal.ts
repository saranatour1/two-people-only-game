import { useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { findItem } from '../../convex/lib/catalog'
import { GAME_DAY, hourAt } from '../../convex/lib/clock'
import { fullFor } from '../../convex/lib/doner'
import type { PetPlace } from '../../convex/lib/pet'
import type { Partner } from './features/feature'
import { nextGoal } from './goals'
import type { Goal } from './goals'
import type { House, Me } from './types'
import type { Seat } from './world/seats'

/** The next step towards the evening on the sofa. Null until all is loaded. */
export function useGoal(
  home: { me: Me; house: House } | null,
  {
    partner,
    petAt,
    seat,
    carrying,
    now,
  }: {
    partner: Partner | null
    petAt: PetPlace | null
    seat: Seat | null
    carrying: string | null
    now: number
  },
): Goal | null {
  const householdId = home ? { householdId: home.house._id } : 'skip'
  const care = useQuery(api.care.current, householdId)
  const doner = useQuery(api.doner.current, householdId)
  if (!home || !care || !doner) return null
  const { me, house } = home
  return nextGoal({
    petName: house.petName,
    me: me._id,
    partner,
    petAt,
    learned: house.learned,
    holds: (carrying && findItem(carrying)?.kind) || null,
    hasFood: (id) => (house.inventory[id] ?? 0) > 0,
    wallet: house.wallet,
    stroked: now - (care.strokedAt ?? 0) < GAME_DAY / 2,
    full: fullFor(doner.players?.[me._id]?.ate, now) > 0,
    hour: hourAt(now),
    onSofa: seat?.group === 'sofa',
  })
}
