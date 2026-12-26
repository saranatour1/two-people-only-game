export const JOIN_CODE_LASTS_MS = 24 * 60 * 60_000

export const isExpired = (expiresAt: number | null | undefined, now: number) =>
  !expiresAt || now >= expiresAt
