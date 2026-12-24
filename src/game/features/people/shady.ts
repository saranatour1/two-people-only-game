import { useEffect } from 'react'
import type { ShadyKind } from '../../../../convex/lib/witnesses'
import { serverNow } from '../../clock'
import { mover } from '../../world/walker'

const going = new Map<symbol, ShadyKind>()
let last: { kind: ShadyKind; at: number } | null = null

export function useShady(kind: ShadyKind | null) {
  useEffect(() => {
    if (!kind) return
    const key = Symbol(kind)
    going.set(key, kind)
    return () => void going.delete(key)
  }, [kind])
}

export function didShady(kind: ShadyKind) {
  last = { kind, at: serverNow() }
}

export const lastShady = () => last

export const shadyNow = (): Array<ShadyKind> => [
  ...going.values(),
  ...(mover.crouching ? (['sneaking'] as const) : []),
]
