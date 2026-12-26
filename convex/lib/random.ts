export type Random = () => number

export const pick = <T>(
  list: ReadonlyArray<T>,
  random: Random = Math.random,
): T => list[Math.min(list.length - 1, Math.floor(random() * list.length))]
