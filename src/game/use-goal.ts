import { useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { findItem } from '../../convex/lib/catalog'
import { fullFor } from '../../convex/lib/doner'
import type { PetPlace } from '../../convex/lib/pet'
import type { Partner } from './features/feature'
import { nextGoal } from './goals'
import type { Goal } from './goals'
import type { House, Me } from './types'
import { SEATS, seatAt } from './world/seats'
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
  const tonight = useQuery(api.favourite.current, householdId)
  const doner = useQuery(api.doner.current, householdId)
  if (!home || !tonight || !doner) return null
  const { me, house } = home
  return nextGoal({
    petName: house.petName,
    me: me._id,
    partner,
    petAt,
    learned: house.learned,
    holds: (carrying && findItem(carrying)?.kind) || null,
    has: (id) => (house.inventory[id] ?? 0) > 0,
    hasBox: house.boxes > 0,
    wallet: house.wallet,
    wish: tonight.wish && tonight.wish.from <= now ? tonight.wish.kind : null,
    ready: tonight.ready,
    full: fullFor(doner.players?.[me._id]?.ate, now) > 0,
    onSofa: seat?.group === 'sofa',
    partnerOnSofa:
      partner?.spot != null &&
      seatAt(SEATS, partner.spot.place, partner.spot)?.group === 'sofa',
  })
}
