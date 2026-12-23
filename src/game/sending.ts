import type { Place } from './world/levels'

/** How often a browser looks whether there is something to tell the server. */
export const LOOK_EVERY_MS = 200
/** How long a walk goes on untold while nobody can see it. */
const UNSEEN_MS = 1_000

type Spot = {
  place: Place
  x: number
  z: number
  turn: number
  carrying: string | null
  gesture?: { id: string; count: number }
}

/**
 * Whether to tell the server where you are now. Every message is a call for you
 * and one for your partner, so a walk that nobody sees is told less often.
 * Stopping, a door, a gesture and what you hold are always told at once.
 */
export function isWorthTelling({
  spot,
  told,
  before,
  isSeen,
  sinceMs,
}: {
  spot: Spot
  /** What the server knows. */
  told: Spot | null
  /** Where you were when this was asked the last time. */
  before: Spot | null
  /** Somebody else is there to see you walk. */
  isSeen: boolean
  /** Since the server was last told something. */
  sinceMs: number
}): boolean {
  if (!told) return true
  const changed =
    spot.place !== told.place ||
    spot.carrying !== told.carrying ||
    spot.gesture?.id !== told.gesture?.id ||
    spot.gesture?.count !== told.gesture?.count
  if (changed) return true
  if (isSameStep(spot, told)) return false
  return isSeen || sinceMs >= UNSEEN_MS || !before || isSameStep(spot, before)
}

const isSameStep = (a: Spot, b: Spot) =>
  a.x === b.x && a.z === b.z && a.turn === b.turn
