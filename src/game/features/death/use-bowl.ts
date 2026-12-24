import { isHere } from '../../../../convex/lib/arrivals'
import { bowlOf } from '../../../../convex/lib/bowl'
import type { Bowl } from '../../../../convex/lib/bowl'
import { useHome } from '../../use-home'
import { useNow } from '../../use-now'
import type { FeatureGame } from '../feature'

/** Grandma's bowl in somebody's hands. */
export const BOWL = 'grandma-bowl'

/** Grandma's bowl right now. Null until the server has answered. */
export function useBowl(game: FeatureGame | null): Bowl | null {
  const now = useNow()
  const home = game ? { householdId: game.house._id } : 'skip'
  const kitchen = useHome('kitchen', home)
  const state = useHome('death', home)
  if (!game || !kitchen || !state) return null
  return bowlOf(
    {
      bowl: kitchen.bowl,
      saladAt: state.saladAt,
      tempts: isHere(game.house.arrived, 'death'),
    },
    now,
  )
}
