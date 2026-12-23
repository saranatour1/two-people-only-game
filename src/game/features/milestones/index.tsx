import { useQuery } from 'convex/react'
import { useEffect, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import { findMilestone } from '../../../../convex/lib/milestones'
import type { Milestone } from '../../../../convex/lib/milestones'
import { MedalIcon, WorkIcon } from '../../ui/icons'
import type { Feature } from '../feature'
import { chime } from '../family/sound'
import { MilestoneSheet } from './sheet'
import { formatSignedMoney } from '~/lib/format'

/** After the line about what you did to deserve it. */
const WAITS_MS = 6_000
const SHOWN_MS = 5_000

/** New ones one after the other, and which of them you have not looked at. */
function useFresh(reached: Record<string, number> | null | undefined) {
  const known = useRef<ReadonlySet<string>>(undefined)
  const [queue, setQueue] = useState<ReadonlyArray<Milestone>>([])
  const [shown, setShown] = useState<Milestone | null>(null)
  const [unseen, setUnseen] = useState<ReadonlyArray<string>>([])
  useEffect(() => {
    if (!reached) {
      known.current = undefined
      setQueue([])
      setUnseen([])
      return
    }
    const before = known.current
    known.current = new Set(Object.keys(reached))
    // What was reached before you came is no news.
    if (!before) return
    const fresh = Object.keys(reached).filter((id) => !before.has(id))
    if (fresh.length === 0) return
    setQueue((all) => [
      ...all,
      ...fresh.flatMap((id) => findMilestone(id) ?? []),
    ])
    setUnseen((all) => [...all, ...fresh])
  }, [reached])
  const next = queue.at(0)
  useEffect(() => {
    if (!next) return
    const starts = setTimeout(() => {
      setShown(next)
      chime()
    }, WAITS_MS)
    const ends = setTimeout(() => {
      setShown(null)
      setQueue((all) => all.slice(1))
    }, WAITS_MS + SHOWN_MS)
    return () => {
      clearTimeout(starts)
      clearTimeout(ends)
    }
  }, [next])
  return { shown, unseen, look: () => setUnseen([]) }
}

/** What the two of you have done with your lives so far. */
export const milestones: Feature = {
  use: (game) => {
    const reached = useQuery(
      api.milestones.current,
      game ? { householdId: game.house._id } : 'skip',
    )
    const { shown, unseen, look } = useFresh(reached)
    if (!game || !reached) return null
    const close = () => {
      look()
      game.close()
    }
    return {
      notice:
        shown && `Milestone: ${shown.name}. ${formatSignedMoney(shown.reward)}`,
      apps: [
        {
          id: 'milestones',
          label: 'Milestones',
          Icon: MedalIcon,
          on: 'both',
          group: 'together',
          count: unseen.length,
          run: game.open,
        },
      ],
      icon:
        unseen.length > 0
          ? {
              label: 'New milestone',
              detail: findMilestone(unseen[0])?.name,
              Icon: MedalIcon,
              run: game.open,
            }
          : !reached.wages && game.partner && game.doing.state === 'free'
            ? {
                label: 'Earn your first wages',
                detail: 'Pick a job on the map',
                Icon: WorkIcon,
                run: game.openMap,
              }
            : null,
      sheet: game.isOpen && (
        <MilestoneSheet reached={reached} fresh={unseen} onClose={close} />
      ),
    }
  },
}
