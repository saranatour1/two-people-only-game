import { Player } from '@convex-dev/batched-replay'
import { useQuery } from 'convex/react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { api } from '../../convex/_generated/api'
import { between } from './partner-steps'
import type { Spot } from './partner-steps'
import { PLAY_BEHIND_MS } from './sending'

/** How often the page around the partner hears where they are. */
const TELL_PAGE_MS = 200

/** Plays back the partner's steps, a moment after they took them. */
export function usePartnerSpot(isWatching: boolean) {
  const answer = useQuery(api.presence.partnerSteps, isWatching ? {} : 'skip')
  // Whoever looks again after a while starts with a new clock.
  const player = useMemo(
    () => new Player<Spot>({ interpolate: between, delayMs: PLAY_BEHIND_MS }),
    [isWatching],
  )
  const latest = useRef(answer)
  useEffect(() => {
    latest.current = answer
    if (answer) player.ingest(answer.userId, answer.batches)
  }, [answer, player])

  /** For every frame. Does not make anything render. */
  const partnerNow = useCallback(() => {
    if (!latest.current) return null
    const { userId, spot } = latest.current
    player.tick()
    return spot ?? player.value(userId) ?? null
  }, [player])

  const [partnerSpot, setPartnerSpot] = useState<Spot | null>(null)
  useEffect(() => {
    const look = () => {
      const now = partnerNow()
      setPartnerSpot((before) =>
        JSON.stringify(before) === JSON.stringify(now) ? before : now,
      )
    }
    look()
    const timer = setInterval(look, TELL_PAGE_MS)
    return () => clearInterval(timer)
  }, [partnerNow])

  return { partnerSpot, partnerNow }
}
