import { useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { doing } from '../../convex/lib/doing'
import type { State } from './features/feature'
import type { House } from './types'
import { useNow } from './use-now'

/** What each of the two is doing: dead, in jail, at work, asleep or free. */
export function useDoing(house: House | undefined) {
  const times = useQuery(
    api.players.current,
    house ? { householdId: house._id } : 'skip',
  )
  const now = useNow()
  return (userId: string | undefined): State => {
    const shift = house?.players.find(({ _id }) => _id === userId)?.shift
    return doing(
      {
        ...times?.find(({ _id }) => _id === userId),
        // A shift lasts until it is paid, even if that is a bit late.
        shiftEndsAt: shift && Math.max(shift.endsAt, now + 1),
      },
      now,
    )
  }
}
