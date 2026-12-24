import { useEffect, useRef, useState } from 'react'

const RELOADED_FOR_KEY = 'reloaded-for'
const CHECK_EVERY_MS = 5 * 60_000

/** The file a page starts with. Its name is different in every version. */
export const entryOf = (page: string): string | null =>
  page.match(/\/assets\/index-[\w-]+\.js/)?.[0] ?? null

/** The version that is online, if it is not the one that runs here. */
export function newerThan(running: string | null, page: string) {
  const online = entryOf(page)
  return running && online && online !== running ? online : null
}

/** The one that runs here. Null while developing, where nothing is replaced. */
export const runningVersion =
  typeof document === 'undefined'
    ? null
    : entryOf([...document.scripts].map(({ src }) => src).join(' '))

async function look() {
  try {
    const answer = await fetch('/', { cache: 'no-store' })
    return answer.ok ? newerThan(runningVersion, await answer.text()) : null
  } catch {
    // Offline. There is a next time.
    return null
  }
}

/**
 * Whether a newer version is online. A tab nobody looks at loads it by itself,
 * as long as `isIdle`: there is nothing to lose then. The files of the old
 * version are gone, so a tab that keeps it misses whatever it had not loaded.
 */
export function useNewVersion(isIdle: boolean) {
  const [newer, setNewer] = useState<string | null>(null)
  const idle = useRef(isIdle)
  idle.current = isIdle

  useEffect(() => {
    if (!runningVersion) return
    const check = async () => {
      const found = await look()
      setNewer(found)
      if (!found || !document.hidden || !idle.current) return
      // Once for each version, or two servers that disagree could go on forever.
      if (sessionStorage.getItem(RELOADED_FOR_KEY) === found) return
      sessionStorage.setItem(RELOADED_FOR_KEY, found)
      window.location.reload()
    }
    const onCheck = () => void check()
    const timer = setInterval(onCheck, CHECK_EVERY_MS)
    document.addEventListener('visibilitychange', onCheck)
    // Something was not there any more, so there may well be a newer version.
    window.addEventListener('vite:preloadError', onCheck)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onCheck)
      window.removeEventListener('vite:preloadError', onCheck)
    }
  }, [])
  return newer !== null
}
