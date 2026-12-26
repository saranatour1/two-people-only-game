import { useSyncExternalStore } from 'react'

const BY_FINGER = '(pointer: coarse)'

export const isTouch = () => window.matchMedia(BY_FINGER).matches

function watch(tell: () => void) {
  const query = window.matchMedia(BY_FINGER)
  query.addEventListener('change', tell)
  return () => query.removeEventListener('change', tell)
}

export const useTouch = () => useSyncExternalStore(watch, isTouch, () => false)
