export const CATCHES_PER_GAME = 3
export const FUN_PER_GAME = 20
export const NEXT_GAME_COUNTS_AFTER_MS = 90_000

export const countsNow = (chasedAt: number | null | undefined, now: number) =>
  now - (chasedAt ?? -Infinity) >= NEXT_GAME_COUNTS_AFTER_MS
