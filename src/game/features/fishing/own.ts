import type { Id } from '../../../../convex/_generated/dataModel'
import type { Water } from '../../../../convex/lib/fishing'
import { serverNow } from '../../clock'
import { goOn, newLine, press, release } from './line'
import type { Line } from './line'

/**
 * Your own line. It changes every frame, so it lives outside React, which only
 * hears about it when something happens.
 */
export const own: {
  line: Line
  water: Water | null
  by: Id<'users'> | null
  /** How clean the river is. Salmon care. */
  clean: number
  /** Whether only the last fish is missing. */
  ready: boolean
} = { line: newLine(), water: null, by: null, clean: 0, ready: false }

/** For a moment after a good strike. */
export const isPraised = ({ clean, time }: { clean: boolean; time: number }) =>
  clean && time < 1.6

const watchers = new Set<() => void>()
let told = ''
/** What the words on the screen depend on. */
const news = () => {
  const { phase, miss } = own.line
  const fight = phase.is === 'fight' ? phase : null
  return [phase.is, fight?.runs, fight && isPraised(fight), miss].join()
}
function tell() {
  if (told === news()) return
  told = news()
  watchers.forEach((watcher) => watcher())
}
export const watch = (watcher: () => void) => {
  watchers.add(watcher)
  return () => void watchers.delete(watcher)
}
export const newsNow = () => told

export function begin(water: Water, by: Id<'users'>) {
  Object.assign(own, { line: newLine(own.line.tackle), water, by })
  tell()
}
/** What you two have by now. It counts from the next cast on. */
export function equip(
  tackle: Line['tackle'],
  { clean, ready }: { clean: number; ready: boolean },
) {
  own.line.tackle = tackle
  Object.assign(own, { clean, ready })
}
/** One frame. */
export function pass(seconds: number) {
  goOn(own.line, seconds)
  tell()
}
export function hold() {
  press(own.line)
  tell()
}
export function letGo() {
  const { line, water, by, clean, ready } = own
  if (!water || !by) return
  release(
    line,
    {
      by,
      water: water.id as never,
      place: water,
      now: serverNow(),
      clean,
      ready,
    },
    Math.random,
  )
  tell()
}
/** Puts the rod down for a moment, without casting. */
export function pause() {
  const { line } = own
  line.held = false
  if (line.phase.is === 'swing') line.phase = { is: 'ready' }
  tell()
}
/** Changes the line, and says so. */
export function change(how: (line: Line) => void) {
  how(own.line)
  tell()
}
