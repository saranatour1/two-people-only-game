import { useEffect, useRef, useState } from 'react'
import { LEVELS, STRANGER, levelOf } from '../../../../convex/lib/people'
import type { Known } from '../../../../convex/lib/people'

const SHOWS_MS = 6_000
type All = Readonly<Record<string, Known>>

const rankOf = (known: Known) => LEVELS.indexOf(levelOf(known))

/** Says for a moment who has just become a better friend, or a worse one. */
export function useLevels(
  homeId: string | undefined,
  known: All | undefined,
  nameOf: (id: string) => string,
): string | null {
  const [news, setNews] = useState<string | null>(null)
  const seen = useRef<{ homeId?: string; known: All }>(null)
  const latest = useRef(nameOf)
  latest.current = nameOf
  useEffect(() => {
    if (!known) return
    const before = seen.current
    seen.current = { homeId, known }
    // What you moved in with is not new.
    if (!before || before.homeId !== homeId) return
    // Everybody they have ever met is in `known`, and nobody leaves it.
    const lines = Object.keys(known).flatMap((id) => {
      const [was, is] = [before.known[id] ?? STRANGER, known[id]].map(rankOf)
      if (was === is) return []
      const who = latest.current(id)
      const level = LEVELS[is]
      if (level.id === 'fed-up') return `${who} is fed up with you.`
      if (is < was) return `${who} likes you less now.`
      return level.id === 'stranger'
        ? `${who} talks to you again.`
        : `New level with ${who}: ${level.name}.`
    })
    if (lines.length > 0) setNews(lines.join(' '))
  }, [homeId, known])
  useEffect(() => {
    if (!news) return
    const timer = setTimeout(() => setNews(null), SHOWS_MS)
    return () => clearTimeout(timer)
  }, [news])
  return news
}
