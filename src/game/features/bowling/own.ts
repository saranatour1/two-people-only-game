import { useSyncExternalStore } from 'react'
import { mover } from '../../world/walker'
import type { Aiming } from './aim'

let aiming: Aiming | null = null
const watchers = new Set<() => void>()
export const aimingNow = () => aiming
export const aimingAtLane = () =>
  mover.doing?.id === 'bowl-aim' ? aiming : null
export function setAiming(next: Aiming | null) {
  aiming = next
  watchers.forEach((tell) => tell())
}
const watch = (tell: () => void) => {
  watchers.add(tell)
  return () => void watchers.delete(tell)
}
export const useAiming = () => useSyncExternalStore(watch, aimingNow)
