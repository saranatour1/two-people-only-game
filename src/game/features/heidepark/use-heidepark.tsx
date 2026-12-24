import { useMutation } from 'convex/react'
import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { Quaternion, Vector3 } from 'three'
import { api } from '../../../../convex/_generated/api'
import { isAboard } from '../../world/aboard'
import { beside } from '../../world/levels'
import type { Spot } from '../../world/spot'
import { board, mover, standAt, useRide, walker } from '../../world/walker'
import type { Ride, View } from '../../world/walker'
import { CoasterIcon, TicketIcon } from '../../ui/icons'
import { useNow } from '../../use-now'
import type { Additions, FeatureGame } from '../feature'
import { hold } from '../moves/movement'
import { rideTime } from './clock'
import { ARRIVAL, BLOCKS, COASTER, MIDDLE, STATION, inPark } from './layout'
import {
  ASIDE,
  CAR_FLOOR_HEIGHT_M,
  ROWS,
  nextIn,
  rowFrame,
  seatOf,
  spotOf,
  trainAt,
  waitingTrain,
} from './track'
import type { SeatIn } from './track'

const Park = lazy(() => import('./scene'))

export const NAME = 'Koloss'
const TOLD_MS = 7_000
/** Nobody gets on in the last moment. */
const GATES_CLOSE_BEFORE_MS = 1_500
/** The trees and the lakes are there before you walk through the gate. */
const PARK_SHOWN_WITHIN_M = 60

/** How far behind and above your head you see it from. */
const VIEW = { behind: 3.1, above: 1.05, head: 0.72, down: 0.2 }
const tilted = new Quaternion()
const aim = new Quaternion()
const [ACROSS, UPWARD] = [new Vector3(1, 0, 0), new Vector3(0, 1, 0)]

/** Over the shoulder of whoever sits there. */
function viewFrom(seat: SeatIn, aside: number, down: number): View {
  const now = rideTime()
  const { at, turn } = rowFrame(seat, now)
  aim
    .copy(turn)
    .multiply(tilted.setFromAxisAngle(UPWARD, aside))
    .multiply(tilted.setFromAxisAngle(ACROSS, down + VIEW.down))
  const head = new Vector3(0, CAR_FLOOR_HEIGHT_M + VIEW.head, 0)
    .applyQuaternion(turn)
    .add(at)
  const up = new Vector3(0, 1, 0).applyQuaternion(turn)
  const eye = new Vector3(0, 0, -VIEW.behind)
    .applyQuaternion(aim)
    .add(head)
    .addScaledVector(up, VIEW.above)
  const look = new Vector3(0, 0, 8)
    .applyQuaternion(aim)
    .add(head)
    .addScaledVector(up, VIEW.above)
  return {
    eye,
    look,
    up,
    at: { x: at.x, z: at.z },
    speed: trainAt(seat.train, now).speed,
  }
}

/** Beside the row they sat in, on the platform. */
const platformAt = (seat: SeatIn) => ({
  x: COASTER.x - 1.9 - (seat.side ? 0 : 0.7),
  z: spotOf(seat).z,
  turn: -Math.PI / 2,
})

export function useHeidepark(game: FeatureGame | null): Additions | null {
  // Once a second, for the trains in the station.
  const now = useNow()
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
  const riding = isAboard(useRide()?.move)
  const isFree = game?.doing.state === 'free'

  const there = game?.partner?.spot
  const theirs =
    there?.place === 'town' && isAboard(there.gesture?.id)
      ? seatOf(there)
      : null
  const mine = riding ? seatOf(walker) : null
  const together =
    mine !== null && theirs !== null && mine.train === theirs.train
  /** Whether they were there on the way round. One of you gets off first. */
  const wasTogether = useRef(false)
  useEffect(() => {
    if (!riding) wasTogether.current = false
    else if (until && now >= until.leaves && together)
      wasTogether.current = true
  })

  // Around once, and then everybody has to get off.
  const isBack = riding && until !== null && now >= until.back
  useEffect(() => {
    if (!isBack) return
    standAt(platformAt(seatOf(walker)))
    setUntil(null)
    setTold(
      wasTogether.current
        ? 'You both held on. Nobody has to know about the screaming.'
        : 'Your legs are a little soft.',
    )
    // Without an answer you still rode it. It only does not count.
    rode().catch(() => undefined)
  }, [isBack])
  useEffect(() => {
    if (riding && !isFree) standAt(platformAt(seatOf(walker)))
  }, [riding, isFree])

  // Space is free in there, and so are your hands.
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

  if (!game) return null
  const { place, outfit, house, partner, petAt } = game
  const isNear = place === 'town' && inPark(walker, PARK_SHOWN_WITHIN_M)

  const getOn = () => {
    if (petAt?.at === 'out' && petAt.userId === game.me._id)
      return setTold(`${house.petName} is too short for this ride.`)
    const train = waitingTrain(rideTime())
    if (train === null) return setTold('Too late. Wait for the next train.')
    const seat: SeatIn = {
      train,
      // Neighbours have their own rows, so nobody sits on anybody.
      row: (house.flat ?? 0) % ROWS,
      side: outfit,
    }
    const { leaves, back } = trainAt(train, rideTime())
    if (leaves - rideTime() < GATES_CLOSE_BEFORE_MS)
      return setTold('The bars are down already. Wait for the next train.')
    standAt(spotOf(seat))
    const ride: Ride = {
      move: 'coaster',
      // The train does all of it.
      go: () => undefined,
      view: (aside, down) => viewFrom(seat, aside, down),
    }
    board(ride)
    setUntil({ leaves, back })
    setTold(null)
  }

  const waits = until !== null && now < until.leaves
  const spots: Array<Spot> = []
  if (isNear && isFree) {
    const spot = {
      id: 'koloss',
      group: 'koloss',
      x: COASTER.x - ASIDE,
      z: STATION.z,
      y: 1.5,
    }
    if (riding) {
      if (waits)
        spots.push({
          ...spot,
          id: 'koloss-off',
          x: walker.x,
          z: walker.z,
          label: 'Get off',
          run: () => {
            standAt(platformAt(seatOf(walker)))
            setUntil(null)
          },
        })
    } else if (waitingTrain(now) !== null)
      // One label for the whole platform, wherever you stand on it.
      spots.push({
        ...spot,
        z: Math.min(
          STATION.z + STATION.d / 2,
          Math.max(STATION.z - STATION.d / 2, walker.z),
        ),
        away: ({ x, z }) =>
          Math.hypot(
            x - COASTER.x,
            Math.max(0, Math.abs(z - STATION.z) - STATION.d / 2),
          ),
        // Anywhere on the platform will do.
        reach: 7,
        label:
          theirs && partner ? `Sit beside ${partner.name}` : `Ride the ${NAME}`,
        run: getOn,
      })
  }

  const seconds = (at: number) => Math.max(1, Math.ceil((at - now) / 1000))
  const onPlatform =
    isNear &&
    Math.abs(walker.x - STATION.x) < STATION.w / 2 + 1 &&
    Math.abs(walker.z - STATION.z) < STATION.d / 2 + 1
  let notice = told
  if (!told && riding && until && waits)
    notice = `Leaves in ${seconds(until.leaves)} s.${
      partner?.spot && !together ? ` ${partner.name} can still get in.` : ''
    } Space puts your hands up.`
  else if (!told && !riding && onPlatform) {
    const train = waitingTrain(now)
    notice =
      train === null
        ? `The next train is here in ${seconds(nextIn(now))} s.`
        : `This train leaves in ${seconds(trainAt(train, now).leaves)} s.`
  }

  return {
    spots,
    alone: riding,
    blocks: { town: BLOCKS },
    scenes: isNear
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
        ...(isNear && { x: ARRIVAL.x, z: ARRIVAL.z }),
        y: 14,
        run: () => game.go('town', beside(ARRIVAL, outfit)),
      },
      ...(isNear
        ? [
            {
              id: 'koloss',
              name: NAME,
              detail: 'Roller coaster',
              Icon: CoasterIcon,
              x: COASTER.x + 20,
              z: COASTER.z,
              y: 30,
              run: () =>
                game.go(
                  'town',
                  beside(
                    { x: STATION.x - 1, z: STATION.z + 6, turn: Math.PI / 2 },
                    outfit,
                  ),
                ),
            },
          ]
        : []),
    ],
    notice,
  }
}
