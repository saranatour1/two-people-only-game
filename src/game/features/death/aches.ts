/** What a body does by itself when it does not feel well. `time` is in seconds. */

const CRAMP = { every: 6.5, share: 0.3 }
const NOD = { every: 7, sinks: 2.6, jerks: 0.22 }

/** Doubling over every few seconds, from 0 to 1. */
export function crampAt(time: number) {
  const part = (time % CRAMP.every) / CRAMP.every
  return part < CRAMP.share ? Math.sin((part / CRAMP.share) * Math.PI) ** 2 : 0
}

/** Falling asleep standing up: down slowly, and up again with a start. */
export function nodAt(time: number) {
  const left = NOD.every - (time % NOD.every)
  if (left < NOD.jerks) return left / NOD.jerks
  const sunk = 1 - (left - NOD.jerks) / NOD.sinks
  return sunk > 0 ? sunk ** 1.5 : 0
}
