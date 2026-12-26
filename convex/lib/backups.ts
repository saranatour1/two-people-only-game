import { v } from 'convex/values'
import type { Infer } from 'convex/values'

export const backupValidator = v.object({
  name: v.string(),
  value: v.optional(v.union(v.string(), v.number(), v.boolean(), v.null())),
  emptyAs: v.optional(v.union(v.literal('list'), v.literal('record'))),
})
export type Backup = Infer<typeof backupValidator>
type Tree = Record<string | number, unknown>

const isTree = (value: unknown): value is Tree =>
  typeof value === 'object' && value !== null

const asPart = (key: string) =>
  encodeURIComponent(key).replaceAll('.', '%2E') || '%'

function keyOf(part: string): string | number {
  if (part === '%') return ''
  return part.startsWith('[') ? Number(part.slice(1)) : decodeURIComponent(part)
}

const keysOf = (name: string) =>
  name.replaceAll('[', '.[').replaceAll(']', '').split('.').map(keyOf)

function backUpValue(name: string, value: unknown): Array<Backup> {
  if (value === undefined) return []
  if (!isTree(value)) return [{ name, value: value as Backup['value'] }]
  if (Array.isArray(value)) {
    if (value.length === 0) return [{ name, emptyAs: 'list' }]
    return value.flatMap((one, at) => backUpValue(`${name}[${at}]`, one))
  }
  const inside = Object.entries(value).filter(([, one]) => one !== undefined)
  if (inside.length === 0) return [{ name, emptyAs: 'record' }]
  return inside.flatMap(([key, one]) =>
    backUpValue(`${name}.${asPart(key)}`, one),
  )
}

export const backUp = (kept: object): Array<Backup> =>
  Object.entries(kept).flatMap(([key, value]) =>
    backUpValue(asPart(key), value),
  )

export function restore(rows: ReadonlyArray<Backup>): Record<string, unknown> {
  const kept: Tree = {}
  for (const { name, value, emptyAs } of rows) {
    const keys = keysOf(name)
    const last = keys.pop()!
    let inside = kept
    keys.forEach((key, at) => {
      const next = keys[at + 1] ?? last
      if (!Object.hasOwn(inside, key))
        inside[key] = typeof next === 'number' ? [] : {}
      inside = inside[key] as Tree
    })
    inside[last] = !emptyAs ? value : emptyAs === 'list' ? [] : {}
  }
  return kept
}

const lines = (kept: object | null | undefined) =>
  backUp(kept ?? {})
    .map(({ name, value, emptyAs }) => JSON.stringify([name, value, emptyAs]))
    .sort()
    .join()

export const isSame = (
  one: object | null | undefined,
  other: object | null | undefined,
): boolean => lines(one) === lines(other)
