const watchers = new Set<(message: string) => void>()

export function onSent(tell: (message: string) => void) {
  watchers.add(tell)
  return () => void watchers.delete(tell)
}

export const didSend = (message: string) =>
  watchers.forEach((tell) => tell(message))
