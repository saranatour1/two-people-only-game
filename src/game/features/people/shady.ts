import { useEffect } from 'react'
import type { ShadyKind } from '../../../../convex/lib/witnesses'
import { serverNow } from '../../clock'
import { mover } from '../../world/walker'

/** What the features say you are at. Read a few times a second, so not state. */
const going = new Map<symbol, ShadyKind>()
let last: { kind: ShadyKind; at: number } | null = null

/** For what looks odd as long as it goes on. Null while you do nothing of it. */
export function useShady(kind: ShadyKind | null) {
  useEffect(() => {
    if (!kind) return
    const key = Symbol(kind)
    going.set(key, kind)
    return () => void going.delete(key)
  }, [kind])
}

/** For something that was done in one moment, in front of whoever is there. */
export function didShady(kind: ShadyKind) {
  last = { kind, at: serverNow() }
}

export const lastShady = () => last

export const shadyNow = (): Array<ShadyKind> => [
  ...going.values(),
  ...(mover.crouching ? (['sneaking'] as const) : []),
]
