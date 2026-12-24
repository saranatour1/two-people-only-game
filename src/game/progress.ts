let loadedFiles = 0
let total = 0
let before = { loaded: 0, total: 0 }
let most = 0
const listeners = new Set<() => void>()

type Manager = {
  onProgress?: (url: string, loaded: number, total: number) => void
}

export function countFiles(manager: Manager) {
  manager.onProgress = (_url, nowLoaded, nowTotal) => {
    loadedFiles = nowLoaded
    total = nowTotal
    const open = total - before.total
    if (open > 0) most = Math.max(most, (loadedFiles - before.loaded) / open)
    for (const tell of listeners) tell()
  }
}

export function beginWait() {
  before = { loaded: loadedFiles, total: loadedFiles }
  most = 0
  for (const tell of listeners) tell()
}

export const progress = () => Math.min(1, most)

export function onProgress(tell: () => void) {
  listeners.add(tell)
  return () => {
    listeners.delete(tell)
  }
}
