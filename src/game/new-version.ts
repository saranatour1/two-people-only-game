import { useEffect, useRef, useState } from 'react'

const RELOADED_FOR_KEY = 'reloaded-for'
const CHECK_EVERY_MS = 5 * 60_000

export const entryOf = (page: string): string | null =>
  page.match(/\/assets\/index-[\w-]+\.js/)?.[0] ?? null

export function newerThan(running: string | null, page: string) {
  const online = entryOf(page)
  return running && online && online !== running ? online : null
}

export const runningVersion =
  typeof document === 'undefined'
    ? null
    : entryOf([...document.scripts].map(({ src }) => src).join(' '))

export async function findNewer() {
  try {
    const answer = await fetch('/', { cache: 'no-store' })
    return answer.ok ? newerThan(runningVersion, await answer.text()) : null
  } catch {
    return null
  }
}

export function useNewVersion(isIdle: boolean) {
  const [newer, setNewer] = useState<string | null>(null)
  const idle = useRef(isIdle)
  idle.current = isIdle

  useEffect(() => {
    if (!runningVersion) return
    const check = async () => {
      const found = await findNewer()
      setNewer(found)
      if (!found || !document.hidden || !idle.current) return
      if (sessionStorage.getItem(RELOADED_FOR_KEY) === found) return
      sessionStorage.setItem(RELOADED_FOR_KEY, found)
      window.location.reload()
    }
    const onCheck = () => void check()
    const timer = setInterval(onCheck, CHECK_EVERY_MS)
    document.addEventListener('visibilitychange', onCheck)
    window.addEventListener('vite:preloadError', onCheck)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onCheck)
      window.removeEventListener('vite:preloadError', onCheck)
    }
  }, [])
  return newer !== null
}
