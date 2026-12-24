import { Vector3 } from 'three'

export type Touch = {
  at: Vector3
  out: Vector3
  way: Vector3
  reach: number
  press: number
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
export const HANDS: ReadonlyArray<Touch> = Object.values(touches)

export function letGo(whose: Whose) {
  touches[whose].reach = 0
  touches[whose].press = 0
  touches[whose].scratch = 0
}
