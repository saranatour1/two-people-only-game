import { useEffect, useRef, useState } from 'react'
import { findMilestone } from '../../../../convex/lib/milestones'
import type { Milestone } from '../../../../convex/lib/milestones'
import { MedalIcon } from '../../ui/icons'
import type { Feature } from '../feature'
import { chime } from '../family/sound'
import { MilestoneSheet } from './sheet'
import { formatSignedMoney } from '~/lib/format'
import { useHome } from '../../use-home'

/** After the line about what you did to deserve it. */
const SHOWN_AFTER_MS = 6_000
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
    }, SHOWN_AFTER_MS)
    const ends = setTimeout(() => {
      setShown(null)
      setQueue((all) => all.slice(1))
    }, SHOWN_AFTER_MS + SHOWN_MS)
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
    const reached = useHome(
      'milestones',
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
        shown &&
        // Some of their names are whole sentences.
        `Milestone: ${shown.name.replace(/\.$/, '')}. ${formatSignedMoney(shown.reward)}`,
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
          : null,
      sheet: game.isOpen && (
        <MilestoneSheet
          reached={reached}
          arrived={game.house.arrived}
          fresh={unseen}
          onClose={close}
        />
      ),
    }
  },
}
