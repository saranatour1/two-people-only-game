import { useMutation } from 'convex/react'
import { lazy, useEffect, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import { findItem, itemName } from '../../../../convex/lib/catalog'
import { closedNow, opensAgain } from '../../../../convex/lib/hours'
import { CLERK_SAYS } from '../../../../convex/lib/post'
import { BoxIcon } from '../../ui/icons'
import { useHome } from '../../use-home'
import { useNow } from '../../use-now'
import { beside } from '../../world/levels'
import { handsFree } from '../feature'
import type { Additions, FeatureGame } from '../feature'
import { MissedCard } from './card'
import { ARRIVAL, BLOCKS, COUNTER } from './places'

const Office = lazy(() => import('./scene'))

const CLERK = 'Frau Stempel'
const NOTICE_MS = 6_000

export function usePost(game: FeatureGame | null): Additions | null {
  const state = useHome('post', game ? { householdId: game.house._id } : 'skip')
  const collect = useMutation(api.post.collect)
  const now = useNow()
  const closed = closedNow('post', now)
  /** The one whose card you have put away. Until then it stays. */
  const [read, setRead] = useState<number | null>(null)
  const [told, setTold] = useState<string | null>(null)
  useEffect(() => {
    if (!told) return
    const timer = setTimeout(() => setTold(null), NOTICE_MS)
    return () => clearTimeout(timer)
  }, [told])

  if (!game || !state) return null
  const { house, place, carrying, run } = game
  const { waiting, missedAt = 0 } = state
  const isFree = game.doing.state === 'free'
  const item = waiting && findItem(waiting.itemId)
  const name = item ? itemName(item, house.species) : 'Your parcel'
  const showMap = () => {
    setRead(missedAt)
    game.openMap()
  }

  return {
    scenes: {
      town: <Office isWaiting={waiting !== undefined} isOpen={!closed} />,
    },
    blocks: { town: BLOCKS },
    pins: [
      {
        id: 'post',
        name: 'Post office',
        detail: waiting && 'Has your parcel',
        opens: opensAgain('post', now),
        Icon: BoxIcon,
        x: ARRIVAL.x,
        z: ARRIVAL.z,
        y: 4,
        strong: waiting !== undefined && !closed,
        stays: waiting !== undefined,
        run: () => {
          setRead(missedAt)
          game.go('town', beside(ARRIVAL, game.outfit))
        },
      },
    ],
    spots:
      waiting && isFree && place === 'town'
        ? [
            {
              id: 'post-collect',
              ...COUNTER,
              y: 1.62,
              reach: 1.9,
              label: closed ?? 'Collect your parcel',
              off: closed !== null,
              run: () =>
                !closed &&
                void run(async () => {
                  const { itemId } = await collect()
                  const free = handsFree(carrying)
                  // Otherwise it is by the door at home, like all the others.
                  if (free) game.carry(itemId)
                  const says =
                    CLERK_SAYS[Math.floor(Math.random() * CLERK_SAYS.length)]
                  setTold(
                    `${CLERK}: “${says}”${free ? '' : ' Your hands are full, so it goes to your front door.'}`,
                  )
                }),
            },
          ]
        : [],
    icon:
      waiting && isFree
        ? {
            label: 'Fetch your parcel',
            detail: closed
              ? `Post office. ${opensAgain('post', now)}.`
              : `${name}, at the post office.`,
            Icon: BoxIcon,
            run: showMap,
          }
        : null,
    call:
      waiting && isFree && read !== missedAt ? (
        <MissedCard
          says={waiting.says}
          name={name}
          onShow={showMap}
          onClose={() => setRead(missedAt)}
        />
      ) : null,
    notice: told,
  }
}
