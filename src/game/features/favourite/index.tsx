import { useMutation } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { lazy, useEffect, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import { serverNow } from '../../clock'
import { HeartIcon } from '../../ui/icons'
import { useNow } from '../../use-now'
import { SEATS, seatAt } from '../../world/seats'
import { catSpot } from '../../world/walker'
import { useWash } from '../bath/use-bath'
import { hand, setFeels } from '../care/hand'
import type { Feature, FeatureGame } from '../feature'
import { pacing, sofaView } from './sofa'
import { useHome } from '../../use-home'
import { onDemand } from '../../ui/on-demand'

const PickSheet = onDemand(async () => (await import('./pick-sheet')).PickSheet)

const CloseUp = lazy(() => import('../care/close-up'))

const CALL_PET_AFTER_MS = 1_200
const CALL_PET_AGAIN_MS = 5_000
const PACE_MS = 100
const MAX_CLIMB_MS = 10_000
const LOOKS_AGAIN_MS = 200
const SHEET_AFTER_CLIMB_MS = 1_500

export type Tonight = NonNullable<
  FunctionReturnType<typeof api.favourite.current>
>

export const favourite: Feature = {
  use: (game) => {
    const tonight =
      useHome('favourite', game ? { householdId: game.house._id } : 'skip') ??
      null
    const now = useNow()
    const { place, petAt } = game ?? {}
    const { wash } = useWash(game)
    const petIsHere =
      place === 'flat' &&
      (petAt === null || petAt?.at === 'flat' || petAt?.at === 'lap')

    const wish =
      tonight?.wish && tonight.wish.from <= now ? tonight.wish.kind : null
    useEffect(() => {
      setFeels({ wish })
      return () => setFeels({ wish: null })
    }, [wish])

    const isPicking = (tonight?.pickingUntil ?? 0) > now
    useGather(
      Boolean(tonight?.ready) &&
        !isPicking &&
        petIsHere &&
        !wash &&
        areOnSofa(game),
    )
    usePacing(isPicking && petIsHere ? tonight!.pickingUntil : null)
    const { picked, climbs, seen } = useNews(tonight)
    const watches = petIsHere && (isPicking || climbs || picked !== null)
    useEffect(() => {
      if (!watches) return
      setFeels({ isClose: true })
      return () => setFeels({ isClose: false })
    }, [watches])

    if (!game || !tonight) return null
    const { petName } = game.house
    const last = picked ?? tonight.last
    const close = () => {
      seen()
      game.close()
    }
    return {
      scenes: watches ? { flat: <CloseUp view={sofaView} /> } : undefined,
      notice: isPicking ? `${petName} is making up its mind.` : null,
      apps: tonight.last
        ? [
            {
              id: 'favourite',
              label: 'Favourite',
              Icon: HeartIcon,
              on: 'phone',
              group: 'together',
              run: game.open,
            },
          ]
        : [],
      sheet:
        last && (game.isOpen || picked) ? (
          <PickSheet
            game={game}
            pick={last}
            wins={tonight.wins}
            onClose={close}
          />
        ) : watches ? (
          <></>
        ) : undefined,
    }
  },
}

const areOnSofa = (game: FeatureGame | null) => {
  if (!game?.partner?.spot || game.seat?.group !== 'sofa') return false
  const { spot, online, doing } = game.partner
  return (
    online &&
    doing.state === 'free' &&
    game.doing.state === 'free' &&
    seatAt(SEATS, spot.place, spot)?.group === 'sofa'
  )
}

function useGather(ready: boolean) {
  const gather = useMutation(api.favourite.gather)
  useEffect(() => {
    if (!ready) return
    const ask = () => void gather().catch(() => undefined)
    let again: ReturnType<typeof setInterval> | undefined
    const first = setTimeout(() => {
      ask()
      again = setInterval(ask, CALL_PET_AGAIN_MS)
    }, CALL_PET_AFTER_MS)
    return () => {
      clearTimeout(first)
      clearInterval(again)
    }
  }, [ready, gather])
}

function usePacing(until: number | null) {
  useEffect(() => {
    if (until === null) return
    const pace = () => {
      hand.held = pacing(until - serverNow())
    }
    pace()
    const timer = setInterval(pace, PACE_MS)
    return () => clearInterval(timer)
  }, [until])
}

function useNews(tonight: Tonight | null) {
  const at = tonight?.last?.at ?? 0
  const loaded = tonight !== null
  const [seenAt, setSeenAt] = useState<number>()
  const [climbed, setClimbed] = useState(0)
  useEffect(() => {
    if (loaded) setSeenAt((before) => before ?? at)
  }, [loaded, at])
  const isNew = seenAt !== undefined && at > seenAt
  useEffect(() => {
    if (!isNew) return
    let left = MAX_CLIMB_MS
    const timer = setInterval(() => {
      if (catSpot.on === 'sofa') left = Math.min(left, SHEET_AFTER_CLIMB_MS)
      left -= LOOKS_AGAIN_MS
      if (left <= 0) setClimbed(at)
    }, LOOKS_AGAIN_MS)
    return () => clearInterval(timer)
  }, [isNew, at])
  return {
    picked: isNew && climbed === at ? (tonight?.last ?? null) : null,
    climbs: isNew && climbed !== at,
    seen: () => setSeenAt(at),
  }
}
