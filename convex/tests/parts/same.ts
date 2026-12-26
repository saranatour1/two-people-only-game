const tidied = (value: unknown, forgets: ReadonlyArray<string>): unknown => {
  if (Array.isArray(value)) return value.map((one) => tidied(one, forgets))
  if (typeof value !== 'object' || value === null) return value
  const kept = Object.entries(value)
    .filter(([name]) => !forgets.includes(name))
    .map(([name, one]) => [name, tidied(one, forgets)] as const)
    .filter(
      ([, one]) =>
        one !== undefined &&
        !(typeof one === 'object' && one && Object.keys(one).length === 0),
    )
    .sort(([one], [other]) => (one < other ? -1 : 1))
  return Object.fromEntries(kept)
}

export const isSameValue = (
  one: unknown,
  other: unknown,
  forgets: ReadonlyArray<string> = [],
): boolean =>
  JSON.stringify(tidied(one ?? {}, forgets)) ===
  JSON.stringify(tidied(other ?? {}, forgets))
