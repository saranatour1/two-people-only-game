/**
 * How far a wait is, counted in files. Loading screens show this before three.js
 * is there, so nothing in here may import it.
 */
let loadedFiles = 0
let total = 0
/** What was there already when the wait began. */
let before = { loaded: 0, total: 0 }
/** New files turn up while others arrive, but a wait never goes backwards. */
let most = 0
const listeners = new Set<() => void>()

type Manager = {
  onProgress?: (url: string, loaded: number, total: number) => void
}

/** Follows what the 3D world loads. */
export function countFiles(manager: Manager) {
  manager.onProgress = (_url, nowLoaded, nowTotal) => {
    loadedFiles = nowLoaded
    total = nowTotal
    const open = total - before.total
    if (open > 0) most = Math.max(most, (loadedFiles - before.loaded) / open)
    for (const tell of listeners) tell()
  }
}

/** Counts from here. Files that are still on their way belong to the new wait. */
export function beginWait() {
  before = { loaded: loadedFiles, total: loadedFiles }
  most = 0
  for (const tell of listeners) tell()
}

/** From 0 to 1. */
export const progress = () => Math.min(1, most)

export function onProgress(tell: () => void) {
  listeners.add(tell)
  return () => {
    listeners.delete(tell)
  }
}
