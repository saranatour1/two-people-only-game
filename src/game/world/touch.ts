import { Vector3 } from 'three'

/**
 * A hand on the pet. It changes on every frame and is read by the arm it
 * belongs to, by the fur under it and by the pet, so it lives outside React
 * like `walker`.
 */
export type Touch = {
  /** The middle of the palm, in the room. */
  at: Vector3
  /** Away from the skin there. */
  out: Vector3
  /** The way it moves over the fur. Not turned round when the hand lifts. */
  way: Vector3
  /** How far the arm has reached out, from 0 to 1. */
  reach: number
  /** How firmly it lies on the fur, from 0 to 1. */
  press: number
  /** How much the fingers scratch, from 0 to 1. */
  scratch: number
}

const makeTouch = (): Touch => ({
  at: new Vector3(),
  out: new Vector3(0, 1, 0),
  way: new Vector3(0, 0, 1),
  reach: 0,
  press: 0,
  scratch: 0,
})

export const touches = { own: makeTouch(), partner: makeTouch() }
export type Whose = keyof typeof touches
/** Both of them, for the pet, which does not care whose it is. */
export const HANDS: ReadonlyArray<Touch> = Object.values(touches)

export function letGo(whose: Whose) {
  touches[whose].reach = 0
  touches[whose].press = 0
  touches[whose].scratch = 0
}
