/**
 * A ball of thread that lies about in every flat and costs nothing. Whoever
 * drags it over the floor has a pet behind them that wants the end of it.
 */

/** So many catches make a game that it remembers. */
export const CATCHES_PER_GAME = 3
/** What one game does against being bored. A box is worth more, as always. */
export const FUN_PER_GAME = 20
/** It plays on, but a new game only counts after this long. */
export const NEXT_GAME_COUNTS_AFTER_MS = 90_000

/** Whether three more catches count as a game yet. */
export const countsNow = (chasedAt: number | null | undefined, now: number) =>
  now - (chasedAt ?? -Infinity) >= NEXT_GAME_COUNTS_AFTER_MS
