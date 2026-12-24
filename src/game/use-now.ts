import { useEffect, useState } from 'react'
import { serverNow } from './clock'

const watchers = new Set<(now: number) => void>()
let timer: ReturnType<typeof setInterval> | undefined

function watch(tell: (now: number) => void) {
  watchers.add(tell)
  timer ??= setInterval(() => {
    const now = serverNow()
    watchers.forEach((one) => one(now))
  }, 1_000)
  return () => {
    watchers.delete(tell)
    if (watchers.size) return
    clearInterval(timer)
    timer = undefined
  }
}

export function useNow() {
  const [now, setNow] = useState(serverNow)
  useEffect(() => watch(setNow), [])
  return now
}
