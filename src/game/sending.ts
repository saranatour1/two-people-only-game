import type { Spot } from './partner-steps.ts'

/** How often a browser looks whether you moved. */
export const LOOK_EVERY_MS = 100
/**
 * How long steps are collected while somebody sees them. Every batch is a call
 * for you and one for your partner, who sees you about this much later.
 */
export const SEND_EVERY_MS = 300
/** For the way, which takes a little longer one time than the next. */
export const SLACK_MS = 150
/**
 * How far behind they see you: one batch, and some time for the way. Left to
 * itself the component starts too close after a step that came alone, and the
 * next walk stutters until it has caught up.
 */
export const PLAY_BEHIND_MS = SEND_EVERY_MS + SLACK_MS
/** How long a walk goes on untold while nobody can see it. */
const UNSEEN_MS = 1_000

/**
 * Whether to tell the server where you are now. A walk that nobody sees is told
 * less often, because then every step is a call for you and for your partner.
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
