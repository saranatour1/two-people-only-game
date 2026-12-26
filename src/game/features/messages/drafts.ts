export type Drafts = ReturnType<typeof createDrafts>

export function createDrafts() {
  const texts = new Map<string, string>()
  const waiting = new Map<string, Array<string>>()
  const watchers = new Set<() => void>()
  const get = (key: string) => texts.get(key) ?? ''
  const set = (key: string, text: string) => {
    texts.set(key, text)
    watchers.forEach((tell) => tell())
  }
  return {
    get,
    set,
    subscribe: (tell: () => void) => {
      watchers.add(tell)
      return () => void watchers.delete(tell)
    },
    /** Sends one after the other. What was not sent goes back into the draft. */
    send: async (key: string, deliver: (text: string) => Promise<boolean>) => {
      const queue = waiting.get(key) ?? []
      waiting.set(key, queue)
      queue.push(get(key))
      set(key, '')
      if (queue.length > 1) return
      while (queue.length > 0) {
        if (await deliver(queue[0])) queue.shift()
        else set(key, [...queue.splice(0), get(key)].filter(Boolean).join(' '))
      }
    },
  }
}
