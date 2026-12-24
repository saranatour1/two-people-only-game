import {
  PAW_DOWN_MS,
  THINKS_ABOUT_IT_MS,
  liftNow,
} from '../../../../convex/lib/trick.ts'
import type { Lesson, Trick } from '../../../../convex/lib/trick'
import { serverNow } from '../../clock.ts'
import type { Whose } from '../../world/touch'

export const trick: {
  whose: Whose | null
  species: 'cat' | 'dog'
  lesson: Lesson | null
  show: NonNullable<Trick['show']> | null
  isThere: boolean
} = { whose: null, species: 'cat', lesson: null, show: null, isThere: false }

const sinceAsked = () => (trick.show ? serverNow() - trick.show.at : -1)

export function pawUp(): boolean {
  const { isThere, lesson, show, species } = trick
  if (!isThere) return false
  if (show) {
    const since = sinceAsked()
    return show.gives && since > THINKS_ABOUT_IT_MS && since < PAW_DOWN_MS
  }
  return lesson !== null && liftNow(lesson.since, serverNow(), species) !== null
}

export const declines = () =>
  trick.isThere &&
  trick.show?.gives === false &&
  sinceAsked() > THINKS_ABOUT_IT_MS
