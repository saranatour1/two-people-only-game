import { doing } from '../../convex/lib/doing'
import type { State } from './features/feature'
import type { House } from './types'
import { useHome } from './use-home'

export function useDoing(house: House | undefined, now: number) {
  const times = useHome('players', house ? { householdId: house._id } : 'skip')
  return (userId: string | undefined): State => {
    const shift = house?.players.find(({ _id }) => _id === userId)?.shift
    return doing(
      {
        ...times?.find(({ _id }) => _id === userId),
        shiftEndsAt: shift && Math.max(shift.endsAt, now + 1),
      },
      now,
    )
  }
}
