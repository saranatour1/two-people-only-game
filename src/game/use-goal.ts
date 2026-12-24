import { findArrival } from '../../convex/lib/arrivals'
import { findItem } from '../../convex/lib/catalog'
import { msUntilHungry } from '../../convex/lib/doner'
import { waitingIn } from '../../convex/lib/post'
import { isOpenAt, isWorthATrip, noWork } from '../../convex/lib/hours'
import type { PetPlace } from '../../convex/lib/pet'
import type { Partner } from './features/feature'
import { nextGoal } from './goals'
import type { Goal } from './goals'
import type { House, Me } from './types'
import { THREAD } from './features/thread/thread'
import { SEATS, seatAt } from './world/seats'
import type { Seat } from './world/seats'
import { useHome } from './use-home'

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
  const tonight = useHome('favourite', householdId)
  const doner = useHome('doner', householdId)
  const kitchen = useHome('kitchen', householdId)
  const post = useHome('post', householdId)
  if (!home || !tonight || !doner || !kitchen || !post) return null
  const { me, house } = home
  const held = carrying ? findItem(carrying) : undefined
  return nextGoal({
    petName: house.petName,
    me: me._id,
    partner,
    petAt,
    learned: house.learned,
    // A treat makes no wish come true. The bar about it says what it is for.
    holds:
      carrying === THREAD
        ? 'toy'
        : held && held.kind !== 'treat'
          ? held.kind
          : null,
    has: (id) => (house.inventory[id] ?? 0) + (kitchen.away?.[id] ?? 0) > 0,
    // While it is shut, there is another way to feed the pet.
    atPost: isOpenAt('post', now) ? waitingIn(post) : [],
    hasBox: house.boxes > 0,
    wallet: house.wallet,
    noWork: noWork(now),
    wish: tonight.wish && tonight.wish.from <= now ? tonight.wish.kind : null,
    ready: tonight.ready,
    full: msUntilHungry(doner.players?.[me._id]?.ate, now) > 0,
    fresh:
      house.fresh && isWorthATrip(house.fresh, now)
        ? (findArrival(house.fresh) ?? null)
        : null,
    onSofa: seat?.group === 'sofa',
    partnerOnSofa:
      partner?.spot != null &&
      seatAt(SEATS, partner.spot.place, partner.spot)?.group === 'sofa',
  })
}
