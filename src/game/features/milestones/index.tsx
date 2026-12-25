import { useMutation } from 'convex/react'
import { useEffect, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import { findMilestone } from '../../../../convex/lib/milestones'
import type { Milestone } from '../../../../convex/lib/milestones'
import { MedalIcon } from '../../ui/icons'
import type { Feature } from '../feature'
import { chime } from '../family/sound'
import { MilestoneSheet } from './sheet'
import { stuckOn } from './sounds'
import { formatSignedMoney } from '~/lib/format'
import { useHome } from '../../use-home'

const SHOWN_AFTER_MS = 6_000
const SHOWN_MS = 5_000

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

function useStickers(server: ReadonlyArray<string> | null | undefined) {
  const send = useMutation(api.milestones.stick)
  const [placed, setPlaced] = useState<ReadonlyArray<string>>([])
  const stick = async (id: string) => {
    setPlaced((all) => [...all, id])
    stuckOn()
    try {
      await send({ id })
    } catch (error) {
      console.error(error)
    } finally {
      setPlaced((all) => all.filter((one) => one !== id))
    }
  }
  return { stuck: [...new Set([...(server ?? []), ...placed])], stick }
}

export const milestones: Feature = {
  use: (game) => {
    const home = game ? { householdId: game.house._id } : 'skip'
    const reached = useHome('milestones', home)
    const { stuck, stick } = useStickers(useHome('stickers', home))
    const { shown, unseen, look } = useFresh(reached)
    if (!game || !reached) return null
    const close = () => {
      look()
      game.close()
    }
    return {
      notice:
        shown &&
        `Milestone: ${shown.name.replace(/\.$/, '')}. ${formatSignedMoney(shown.reward)}`,
      apps: [
        {
          id: 'milestones',
          label: 'Milestones',
          Icon: MedalIcon,
          on: 'both',
          group: 'together',
          count: Object.keys(reached).filter(
            (id) => findMilestone(id) && !stuck.includes(id),
          ).length,
          run: game.open,
        },
      ],
      icon:
        unseen.length > 0
          ? {
              label: 'New sticker',
              detail: findMilestone(unseen[0])?.name,
              Icon: MedalIcon,
              run: game.open,
            }
          : null,
      sheet: game.isOpen && (
        <MilestoneSheet
          reached={reached}
          arrived={game.house.arrived}
          stuck={stuck}
          onStick={stick}
          onClose={close}
        />
      ),
    }
  },
}
