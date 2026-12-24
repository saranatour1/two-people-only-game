import { DISH_IDS, FOOD_IDS, stockOf } from '../../../../convex/lib/kitchen'
import type { Kitchen, ThingId } from '../../../../convex/lib/kitchen'
import { mover } from '../../world/walker'
import type { Partner } from '../feature'
import type { Signal } from '../moves/moves'
import { thingsIn } from './items'
import type { StoreId } from './places'

/** Changes every frame, so it lives outside React. */
export const view = {
  /** The buttons over the shelves, for the scene to put in place. */
  buttons: new Map<string, HTMLElement>(),
}

/** The move of somebody with their hands in a cupboard. */
export const RUMMAGE = 'rummage'
/** Halfway from the fridge to the pantry, and from there to the cupboard. */
const [PANTRY_FROM, PANTRY_TO] = [1.85, 2.9]

/** Which door somebody holds open, if any. The partner's browser sees the same. */
export const openedBy = (
  someone:
    { x: number; z: number; gesture?: Pick<Signal, 'id'> | null } | undefined,
): StoreId | null =>
  someone?.gesture?.id === RUMMAGE && someone.z < -3 && someone.x > 0
    ? someone.x < PANTRY_FROM
      ? 'fridge'
      : someone.x < PANTRY_TO
        ? 'pantry'
        : 'cupboard'
    : null

/** Whether anybody's hands go round, over the stove or over the sink. */
export const isAtIt = (
  move: 'stir' | 'scrub',
  here: boolean,
  partner: Partner | null,
) =>
  (here && mover.doing?.id === move) ||
  (partner?.spot?.place === 'flat' && partner.spot.gesture?.id === move)

/** What you can see on the shelves: all there is, minus what somebody holds. */
export function shelvesOf(
  kitchen: Kitchen,
  held: ReadonlyArray<string | null | undefined>,
): Record<string, number> {
  const inHands = held.flatMap(thingsIn)
  const holding = (id: ThingId) => inHands.filter((one) => one === id).length
  return {
    ...kitchen.away,
    ...Object.fromEntries(
      FOOD_IDS.map((id) => [id, stockOf(kitchen, id) - holding(id)]),
    ),
    ...Object.fromEntries(
      DISH_IDS.map((id) => [
        id,
        kitchen.table?.includes(id) || holding(id) ? 0 : 1,
      ]),
    ),
  }
}
