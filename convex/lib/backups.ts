import { v } from 'convex/values'
import type { Infer } from 'convex/values'

export const backedUpValidator = v.object({
  feature: v.string(),
  path: v.array(v.union(v.string(), v.number())),
  value: v.optional(v.union(v.string(), v.number(), v.boolean(), v.null())),
  empty: v.optional(v.union(v.literal('list'), v.literal('record'))),
})
export type BackedUp = Infer<typeof backedUpValidator>
type Path = BackedUp['path']
type Tree = Record<string | number, unknown>

const isTree = (value: unknown): value is Tree =>
  typeof value === 'object' && value !== null

function leavesOf(
  feature: string,
  path: Path,
  value: unknown,
): Array<BackedUp> {
  if (value === undefined) return []
  if (!isTree(value))
    return [{ feature, path, value: value as BackedUp['value'] }]
  const inside: Array<[string | number, unknown]> = Array.isArray(value)
    ? value.map((one, at) => [at, one])
    : Object.entries(value).filter(([, one]) => one !== undefined)
  if (inside.length === 0)
    return [{ feature, path, empty: Array.isArray(value) ? 'list' : 'record' }]
  return inside.flatMap(([key, one]) => leavesOf(feature, [...path, key], one))
}

export const backUp = (kept: object): Array<BackedUp> =>
  Object.entries(kept).flatMap(([feature, value]) =>
    leavesOf(feature, [], value),
  )

export function restore(
  rows: ReadonlyArray<BackedUp>,
): Record<string, unknown> {
  const kept: Tree = {}
  for (const { feature, path, value, empty } of rows) {
    const keys = [feature, ...path]
    const last = keys.pop()!
    let inside = kept
    keys.forEach((key, at) => {
      const next = keys[at + 1] ?? last
      inside[key] ??= typeof next === 'number' ? [] : {}
      inside = inside[key] as Tree
    })
    inside[last] = !empty ? value : empty === 'list' ? [] : {}
  }
  return kept
}

const lines = (kept: object | null | undefined) =>
  backUp(kept ?? {})
    .map(({ feature, path, value, empty }) =>
      JSON.stringify([feature, path, value, empty]),
    )
    .sort()
    .join()

export const isSame = (
  one: object | null | undefined,
  other: object | null | undefined,
): boolean => lines(one) === lines(other)
