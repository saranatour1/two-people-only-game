import { useMutation } from 'convex/react'
import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { api } from '~/lib/api'
import { isAboard } from '../../world/aboard'
import { beside } from '../../world/levels'
import type { Spot } from '../../world/spot'
import { board, mover, standAt, useRide, walker } from '../../world/walker'
import {
  BoatIcon,
  CarouselIcon,
  CoasterIcon,
  TicketIcon,
  TowerIcon,
  WheelIcon,
} from '../../ui/icons'
import { useTouch } from '../../touch'
import { useNow } from '../../use-now'
import type { Additions, FeatureGame } from '../feature'
import { hold } from '../moves/movement'
import { loose } from '../../outdoors/obstacles'
import { rideTime } from './clock'
import { ARRIVAL, BLOCKS, MIDDLE, inPark } from './layout'
import {
  RIDES,
  awayFrom,
  nextIn,
  platformNear,
  seatedOn,
  viewOf,
  heidebahnBodies,
  openGroup,
} from './rides'
import type { Attraction, Seat } from './rides'

const Park = lazy(() => import('./scene'))

const TOLD_MS = 7_000
const PARK_SHOWN_WITHIN_M = 60
const REACH_M = 5
const LEFT_LINE_BEYOND_M = 7

const ICONS: Record<string, typeof CoasterIcon> = {
  freifall: TowerIcon,
  riesenrad: WheelIcon,
  kettenflieger: CarouselIcon,
  karussell: CarouselIcon,
  windjammer: BoatIcon,
  wildwasser: BoatIcon,
  heidebahn: TicketIcon,
}

const seconds = (from: number, to: number) =>
  Math.max(1, Math.ceil((to - from) / 1000))

const isStillInLine = ({
  ride,
  platform,
}: {
  ride: Attraction
  platform: number
}) =>
  platformNear(ride, walker) === platform &&
  awayFrom(ride, walker) < LEFT_LINE_BEYOND_M

export function useHeidepark(game: FeatureGame | null): Additions | null {
  const now = useNow()
  const touch = useTouch()
  const rode = useMutation(api.heidepark.rode)
  const [told, setTold] = useState<string | null>(null)
  useEffect(() => {
    if (!told) return
    const timer = setTimeout(() => setTold(null), TOLD_MS)
    return () => clearTimeout(timer)
  }, [told])
  const [until, setUntil] = useState<{ leaves: number; back: number } | null>(
    null,
  )
  const [line, setLine] = useState<{
    ride: Attraction
    platform: number
  } | null>(null)
  const riding = isAboard(useRide()?.move)
  const isFree = game?.doing.state === 'free'

  const there = game?.partner?.spot
  const theirs =
    there?.place === 'town' && isAboard(there.gesture?.id)
      ? seatedOn(there)
      : null
  const mine = riding ? seatedOn(walker) : null
  const together =
    mine !== null &&
    theirs !== null &&
    mine.ride === theirs.ride &&
    mine.seat.group === theirs.seat.group
  const wasTogether = useRef(false)
  useEffect(() => {
    if (!riding) wasTogether.current = false
    else if (until && now >= until.leaves && together)
      wasTogether.current = true
  })

  const getOff = (ride: Attraction, seat: Seat, isDone: boolean) => {
    const steps = isDone ? ride.exit : (ride.stepOff ?? ride.exit)
    standAt(steps(seat))
    setUntil(null)
  }
  const isBack = riding && until !== null && now >= until.back
  useEffect(() => {
    if (!isBack || !mine) return
    getOff(mine.ride, mine.seat, true)
    setTold(mine.ride.told[wasTogether.current ? 'both' : 'alone'])
    rode().catch(() => undefined)
  }, [isBack])
  useEffect(() => {
    if (riding && !isFree && mine) getOff(mine.ride, mine.seat, false)
  }, [riding, isFree])

  useEffect(() => {
    if (!riding) return
    const press = (event: KeyboardEvent) => {
      if (event.code !== 'Space' || event.repeat) return
      const { target } = event
      if (
        target instanceof Element &&
        target.closest('button, a, input, textarea, select, dialog')
      )
        return
      event.preventDefault()
      hold(mover, mover.doing?.id === 'coaster' ? 'coaster-up' : 'coaster')
    }
    window.addEventListener('keydown', press)
    return () => window.removeEventListener('keydown', press)
  }, [riding])

  useEffect(() => {
    if (line && (riding || !isFree || !isStillInLine(line))) setLine(null)
    else if (line && openGroup(line.ride, rideTime(), walker) !== null)
      getOn(line.ride)
  }, [line, riding, isFree, now])

  const isHere = game?.place === 'town' && inPark(walker, PARK_SHOWN_WITHIN_M)
  useEffect(() => {
    if (!isHere) return
    const trains = () => heidebahnBodies(rideTime())
    loose.add(trains)
    return () => void loose.delete(trains)
  }, [isHere])

  const getOn = (ride: Attraction) => {
    if (!game) return
    const { outfit, house, petAt } = game
    if (petAt?.at === 'out' && petAt.userId === game.me._id) {
      setLine(null)
      return setTold(`${house.petName} is too short for this ride.`)
    }
    const group = openGroup(ride, rideTime(), walker)
    if (group === null) {
      setTold(null)
      return setLine({ ride, platform: platformNear(ride, walker) })
    }
    const { leaves, back } = ride.at(group, rideTime())
    const seat: Seat = {
      group,
      row: (house.flat ?? 0) % ride.rows,
      side: outfit,
    }
    setLine(null)
    standAt(ride.spotOf(seat))
    board({
      move: 'coaster',
      go: () => undefined,
      view: (aside, down) => viewOf({ ride, seat }, rideTime(), aside, down),
    })
    setUntil({ leaves, back })
    setTold(null)
  }

  if (!game) return null
  const { outfit, partner } = game
  const waits = until !== null && now < until.leaves
  const near = isHere
    ? RIDES.reduce<{ ride: Attraction; away: number } | null>((best, ride) => {
        const away = awayFrom(ride, walker)
        return best && best.away <= away ? best : { ride, away }
      }, null)
    : null
  const spots: Array<Spot> = []
  if (isHere && isFree && riding && mine && waits)
    spots.push({
      id: `${mine.ride.id}-off`,
      group: 'heidepark',
      x: walker.x,
      z: walker.z,
      y: 1.5,
      label: 'Get off',
      run: () => getOff(mine.ride, mine.seat, false),
    })
  else if (isHere && isFree && !riding && near && near.away < REACH_M * 2) {
    const { ride } = near
    const group = openGroup(ride, rideTime(), walker)
    const platform = platformNear(ride, walker)
    const area = ride.platforms[platform]
    const goes = ride.goes ? ` ${ride.goes(platform)}` : ''
    const isWaitingForYou =
      group !== null &&
      theirs?.ride === ride &&
      theirs.seat.group === group &&
      partner
    spots.push({
      id: ride.id,
      group: 'heidepark',
      x: Math.min(area.x + area.w / 2, Math.max(area.x - area.w / 2, walker.x)),
      z: Math.min(area.z + area.d / 2, Math.max(area.z - area.d / 2, walker.z)),
      y: 1.5,
      away: (at) => awayFrom(ride, at),
      reach: REACH_M,
      label: isWaitingForYou
        ? `Sit beside ${partner.name}`
        : line?.ride === ride
          ? 'Leave the line'
          : `Ride the ${ride.name}${goes}`,
      run: () => (line?.ride === ride ? setLine(null) : getOn(ride)),
    })
  }

  let notice = told
  if (!told && riding && until && waits)
    notice = `Leaves in ${seconds(now, until.leaves)} s.${
      partner?.spot && !together ? ` ${partner.name} can still get in.` : ''
    }${touch ? '' : ' Space puts your hands up.'}`
  else if (!told && !riding && line)
    notice = `You're in line for the ${line.ride.name}. It's here in ${seconds(now, nextIn(line.ride, now))} s, and you get on by yourself.`
  else if (!told && !riding && near && near.away < REACH_M) {
    const { ride } = near
    const group = openGroup(ride, rideTime(), walker)
    notice =
      group === null
        ? `${ride.name}: the next one is here in ${seconds(now, nextIn(ride, now))} s.`
        : `${ride.name}: leaves in ${seconds(now, ride.at(group, now).leaves)} s.`
  }

  return {
    spots,
    alone: riding,
    blocks: { town: BLOCKS },
    scenes: isHere
      ? {
          town: (
            <Suspense>
              <Park />
            </Suspense>
          ),
        }
      : {},
    pins: [
      {
        id: 'heidepark',
        name: 'Heide Park',
        Icon: TicketIcon,
        ...MIDDLE,
        ...(isHere && { x: ARRIVAL.x, z: ARRIVAL.z }),
        y: 14,
        stays: true,
        run: () => game.go('town', beside(ARRIVAL, outfit)),
      },
      ...(isHere
        ? RIDES.map((ride) => ({
            id: ride.id,
            name: ride.name,
            detail: ride.detail,
            Icon: ICONS[ride.id] ?? CoasterIcon,
            x: ride.middle.x,
            z: ride.middle.z,
            y: ride.high,
            run: () =>
              game.go(
                'town',
                beside(ride.exit({ group: 1, row: 0, side: 0 }), outfit),
              ),
          }))
        : []),
    ],
    notice,
  }
}
