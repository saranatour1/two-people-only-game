import { lazy } from 'react'
import { timeAtHome } from '../../clock'
import { PUB } from '../../../../convex/lib/drinks'
import { BeerIcon } from '../../ui/icons'
import { useNow } from '../../use-now'
import type { Spot } from '../../world/spot'
import type { Feature, FeatureGame } from '../feature'
import { BLOCKS, GROUP, SEATS, TABLE } from './places'
import { ENDS, STARTS, isFridayBeer, lastFriday } from './time'
import { formatMinutes } from '~/lib/format'

const Table = lazy(() => import('./scene'))

const MINUTE = 60_000
const REMINDS_BEFORE_MS = 5 * MINUTE
const NOTICE_MS = 9_000

function useFriday(game: FeatureGame | null) {
  const now = timeAtHome(useNow())
  if (!game) return null
  const { seat, place } = game
  const free = game.doing.state === 'free'
  const isAtTable = seat?.group === GROUP
  const { toldFrom, from, to } = lastFriday(now)
  const isOn = isFridayBeer(now)

  const spots: Array<Spot> = []
  if (free && place === 'town') {
    if (isAtTable)
      spots.push({
        id: 'friday-up',
        group: GROUP,
        name: PUB.name,
        x: seat.x,
        z: seat.z,
        y: 1.25,
        label: 'Get up',
        run: game.getUp,
      })
    else if (!seat)
      spots.push({
        id: 'friday-sit',
        x: SEATS[0].x,
        z: TABLE.z,
        y: 1.25,
        reach: 2,
        label: 'Sit down',
        run: () => game.sit(GROUP),
      })
  }

  const isSoon = now >= from - REMINDS_BEFORE_MS && now < from
  const saidAt = isSoon ? from - REMINDS_BEFORE_MS : from
  const isNews = (isSoon || isOn) && now - saidAt < NOTICE_MS
  return {
    spots,
    blocks: { town: BLOCKS },
    scenes: { town: <Table /> },
    icon:
      now >= toldFrom && now < to && !isAtTable
        ? {
            label: isOn ? 'Friday beer is on' : `Friday beer at ${STARTS}`,
            detail: isOn
              ? `At ${PUB.name} until ${ENDS}.`
              : `In ${formatMinutes(Math.ceil((from - now) / MINUTE) * MINUTE)}, at ${PUB.name}.`,
            Icon: BeerIcon,
            run: game.openMap,
          }
        : null,
    notice:
      free && isNews && !isAtTable
        ? isOn
          ? `Friday beer is on, at ${PUB.name}.`
          : `Friday beer starts in ${formatMinutes(REMINDS_BEFORE_MS)}, at ${PUB.name}.`
        : null,
  }
}

export const friday: Feature = { use: useFriday, seats: SEATS }
