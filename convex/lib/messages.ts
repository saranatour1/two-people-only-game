type Limits = { maxLength: number; most: number; withinMs: number }

export const PRIVATE: Limits = { maxLength: 500, most: 10, withinMs: 20_000 }
export const TOWN: Limits = { maxLength: 200, most: 3, withinMs: 30_000 }

export function waitSeconds(
  newestFirst: ReadonlyArray<number>,
  now: number,
  { most, withinMs }: Limits,
): number {
  const oldest = newestFirst.at(most - 1)
  return oldest === undefined
    ? 0
    : Math.max(0, Math.ceil((oldest + withinMs - now) / 1_000))
}
