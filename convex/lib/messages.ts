export const MAX_MESSAGE_LENGTH = 500
export const MOST_AT_ONCE = 10
export const AT_ONCE_MS = 20_000

export function waitSeconds(
  newestFirst: ReadonlyArray<number>,
  now: number,
): number {
  const oldest = newestFirst.at(MOST_AT_ONCE - 1)
  return oldest === undefined
    ? 0
    : Math.max(0, Math.ceil((oldest + AT_ONCE_MS - now) / 1_000))
}
