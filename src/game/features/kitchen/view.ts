import type { Signal } from '../moves/moves'
import type { StoreId } from './places'

/** Changes every frame, so it lives outside React. */
export const view = {
  /** The buttons over the shelves, for the scene to put in place. */
  buttons: new Map<string, HTMLElement>(),
}

/** The move of somebody with their hands in a cupboard. */
export const RUMMAGE = 'rummage'
/** Halfway between the fridge and the cupboard. */
const BETWEEN = 2.6

/** Which door somebody holds open, if any. The partner's browser sees the same. */
export const openedBy = (
  someone:
    { x: number; z: number; gesture?: Pick<Signal, 'id'> | null } | undefined,
): StoreId | null =>
  someone?.gesture?.id === RUMMAGE && someone.z < -3 && someone.x > 0
    ? someone.x < BETWEEN
      ? 'fridge'
      : 'cupboard'
    : null
