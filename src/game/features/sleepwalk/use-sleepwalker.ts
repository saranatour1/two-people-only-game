import type { Id } from '../../../../convex/_generated/dataModel'
import { pileAt } from '../../../../convex/lib/trash'
import { serverNow } from '../../clock'
import { useHome } from '../../use-home'
import type { Place } from '../../world/levels'
import { CRATE } from '../trash/use-trash'
import { stepAt } from './route'
import type { Step } from './route'

/** Somebody who walks about in their sleep. */
export type Sleepwalker = {
  /** Where they are this very frame. Null once they are back in bed. */
  live: () => Step | null
  carrying: string | null
  isOut: boolean
}

/** A step, as the browser hears it from somebody who is awake. */
export const spotOf = ({ x, z, turn, does }: Step) => ({
  place: 'flat' as Place,
  x,
  z,
  turn,
  gesture: { id: does ?? 'sleepwalk', count: 0 },
})

/** Says who of the two is up right now, once a second. */
export function useSleepwalkers(
  householdId: Id<'households'> | undefined,
  now: number,
): (userId: Id<'users'> | undefined, isAsleep: boolean) => Sleepwalker | null {
  const home = householdId ? { householdId } : 'skip'
  const sleep = useHome('sleep', home)
  const trash = useHome('trash', home)
  return (userId, isAsleep) => {
    const night = userId && isAsleep && sleep?.players[userId]?.night
    const step = night && stepAt(night, now)
    if (!night || !step) return null
    const [first = 'newspaper'] = pileAt(trash ?? {}, now).pile
    return {
      live: () => stepAt(night, serverNow()),
      carrying: step.carries ? CRATE + first : null,
      isOut: step.isOut,
    }
  }
}
