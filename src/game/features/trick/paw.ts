import {
  PAW_DOWN_MS,
  THINKS_ABOUT_IT_MS,
  liftNow,
} from '../../../../convex/lib/trick.ts'
import type { Lesson, Trick } from '../../../../convex/lib/trick'
import { serverNow } from '../../clock.ts'
import type { Whose } from '../../world/touch'

/**
 * A hand held out for the pet's paw. The pet reads it on every frame, so it
 * lives outside React like `walker`. When the paw goes up follows from the time
 * alone, so both screens show the same.
 */
export const trick: {
  /** Whose hand it is. Null while nobody holds one out. */
  whose: Whose | null
  species: 'cat' | 'dog'
  lesson: Lesson | null
  show: NonNullable<Trick['show']> | null
  /** The pet has arrived and sits in front of it. */
  isThere: boolean
} = { whose: null, species: 'cat', lesson: null, show: null, isThere: false }

const sinceAsked = () => (trick.show ? serverNow() - trick.show.at : -1)

/** Whether its paw is up right now. */
export function pawUp(): boolean {
  const { isThere, lesson, show, species } = trick
  if (!isThere) return false
  if (show) {
    const since = sinceAsked()
    return show.gives && since > THINKS_ABOUT_IT_MS && since < PAW_DOWN_MS
  }
  return lesson !== null && liftNow(lesson.since, serverNow(), species) !== null
}

/** It knows very well what you want. */
export const declines = () =>
  trick.isThere &&
  trick.show?.gives === false &&
  sinceAsked() > THINKS_ABOUT_IT_MS
