import { timeAtHome } from './clock'
import { useQuery } from './use-query'
import { useEffect, useState } from 'react'
import { api } from '~/lib/api'
import { findArrival } from '../../convex/lib/arrivals'
import { washAt } from '../../convex/lib/bath'
import { findItem } from '../../convex/lib/catalog'
import { msUntilHungry } from '../../convex/lib/doner'
import { waitingIn } from '../../convex/lib/post'
import { hasFreeBox } from '../../convex/lib/trash'
import { isOpenAt, isWorthATrip, noWork } from '../../convex/lib/hours'
import type { PetPlace } from '../../convex/lib/pet'
import { handsFree } from './features/feature'
import type { Partner } from './features/feature'
import { PET_FOOD } from '../../convex/lib/kitchen'
import { nextGoal } from './goals'
import type { Facts, Goal } from './goals'
import type { House, Me } from './types'
import { THREAD } from './features/thread/thread'
import { isFull } from './spots'
import { SEATS, seatAt } from './world/seats'
import type { Seat } from './world/seats'
import { useHome } from './use-home'

const HAS_RUNG_KEY = 'has-rung'

export function useGoal(
  home: { me: Me; house: House } | null,
  {
    partner,
    petAt,
    seat,
    carrying,
    parcels,
    now,
  }: {
    partner: Partner | null
    petAt: PetPlace | null
    seat: Seat | null
    carrying: string | null
    parcels: ReadonlyArray<readonly [itemId: string, count: number]>
    now: number
  },
): Goal | null {
  const householdId = home ? { householdId: home.house._id } : 'skip'
  const tonight = useHome('favourite', householdId)
  const doner = useHome('doner', householdId)
  const kitchen = useHome('kitchen', householdId)
  const post = useHome('post', householdId)
  const care = useHome('care', householdId)
  const bath = useHome('bath', householdId)
  const trash = useHome('trash', householdId)
  const visits = useHome('visits', householdId)
  const [hasRung, setHasRung] = useState(
    () => localStorage.getItem(HAS_RUNG_KEY) !== null,
  )
  const rings = Boolean(visits?.rang ?? visits?.mine)
  useEffect(() => {
    if (!rings) return
    localStorage.setItem(HAS_RUNG_KEY, 'yes')
    setHasRung(true)
  }, [rings])
  const landing = useQuery(
    api.neighbours.landing,
    home && !hasRung && tonight?.last && !tonight.ready
      ? { householdId: home.house._id }
      : 'skip',
  )
  if (!home || !tonight || !doner || !kitchen || !post) return null
  const { me, house } = home
  return nextGoal({
    petName: house.petName,
    me: me._id,
    partner,
    petAt,
    isInBath:
      (petAt === null || petAt.at === 'flat') &&
      washAt(bath ?? undefined, now) !== null,
    isCross: (care?.crossUntil ?? 0) > now,
    isPetFull: isFull(house, now),
    learned: house.learned,
    holds: heldFor(carrying),
    partnerHolds: heldFor(partner?.spot?.carrying ?? null),
    where: (id) =>
      parcels.some(([itemId]) => itemId === id) || isLovedToy(house, id)
        ? 'door'
        : (kitchen.away?.[id] ?? 0) > 0
          ? PET_FOOD[id]
          : null,
    coming: house.deliveries.map(({ itemId }) => itemId),
    atPost: isOpenAt('post', timeAtHome(now)) ? waitingIn(post) : [],
    hasBox: house.boxes > 0,
    hasFreeBox: hasFreeBox(trash, now),
    wallet: house.wallet,
    noWork: noWork(timeAtHome(now)),
    wish: tonight.wish && tonight.wish.from <= now ? tonight.wish.kind : null,
    ready: tonight.ready,
    full: msUntilHungry(doner.players?.[me._id]?.ate, now) > 0,
    fresh:
      house.fresh && isWorthATrip(house.fresh, timeAtHome(now))
        ? (findArrival(house.fresh) ?? null)
        : null,
    isFirstEvening: tonight.last === null,
    hasNewNeighbours:
      !hasRung &&
      (landing?.flats.some(({ flat, lit }) => lit && flat !== landing.myFlat) ??
        false),
    onSofa: seat?.group === 'sofa',
    partnerOnSofa:
      partner?.spot != null &&
      seatAt(SEATS, partner.spot.place, partner.spot)?.group === 'sofa',
  })
}

function heldFor(carrying: string | null): Facts['holds'] {
  if (carrying === THREAD) return 'thread'
  if (carrying === 'box') return 'toy'
  const held = carrying ? findItem(carrying) : undefined
  if (held && held.kind !== 'treat') return held.kind
  return handsFree(carrying) ? null : 'other'
}

const isLovedToy = ({ learned, inventory }: House, id: string) =>
  (inventory[id] ?? 0) > 0 &&
  learned.some(({ itemId, verdict }) => itemId === id && verdict === 'loves') &&
  findItem(id)?.kind === 'toy'
