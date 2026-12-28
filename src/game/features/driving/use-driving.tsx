import { useMutation } from 'convex/react'
import { lazy, useEffect, useMemo, useRef, useState } from 'react'
import { api } from '~/lib/api'
import { TRUNK_HOLDS, count } from '../../../../convex/lib/sleep'
import { FOLK } from '../../../../convex/lib/people'
import {
  board,
  canStand,
  mover,
  pressBrake,
  standAt,
  useRide,
  walker,
} from '../../world/walker'
import type { Spot } from '../../world/spot'
import { BottleIcon, CarIcon } from '../../ui/icons'
import type { Additions, FeatureGame } from '../feature'
import { frameTime } from '../../clock'
import { showAtOnce } from '../../use-current'
import { bodyOf, theirTime } from '../people/folk'
import { whereabouts } from '../people/routes'
import {
  bodywork,
  carNow,
  carOf,
  doorstep,
  followOthers,
  isInCar,
  isSeat,
  own,
  partner as driver,
  seen,
} from './car'
import type { SeatId } from './car'
import { Dash } from './dash'
import { drive, fromCar, mustStopFor } from './drive'
import { clink } from '../sleep/clink'
import { again } from '../moves/movement'
import { limitFor } from './roads'
import { bump, door, honk } from './sound'
import { loose } from '../../outdoors/obstacles'
import { useHome } from '../../use-home'
import { isTouch } from '../../touch'

const Car = lazy(() => import('./scene'))

const CAR_NAME = 'Grandma’s car'
const NOTICE_SHOWN_MS = 7_000
const SAVE_EVERY_MS = 20_000
const SOFT_KNOCK_BELOW = 1.2
const HONKS_EVERY_MS = 1_000

let honkedAt = -Infinity
/** Your partner hears it because the count of your move goes up. */
function honks() {
  if (mover.doing?.id !== 'drive') return
  if (performance.now() - honkedAt < HONKS_EVERY_MS) return
  honkedAt = performance.now()
  again(mover)
  honk()
}

export function onFoot(
  game: FeatureGame | null,
  counts: (move: string | undefined) => boolean = () => true,
) {
  const people: Array<{ x: number; z: number }> = Object.keys(FOLK)
    .filter((id) => id !== 'grandma' || whereabouts(id, theirTime(id)))
    .map(bodyOf)
  const others = [
    game?.partner?.spot && game.partner.now(),
    ...(game?.neighbours ?? []).map(({ live, spot }) => live?.() ?? spot),
  ]
  for (const spot of others)
    if (
      spot?.place === 'town' &&
      !isInCar(spot.gesture?.id) &&
      counts(spot.gesture?.id)
    )
      people.push(spot)
  return people
}

export function useDriving(game: FeatureGame | null): Additions | null {
  const parked = useHome(
    'driving',
    game ? { householdId: game.house._id } : 'skip',
  )
  const sleep = useHome(
    'sleep',
    game ? { householdId: game.house._id } : 'skip',
  )
  const inCar = count(sleep?.trunk)
  const loadCar = useMutation(api.sleep.loadCar)
  const take = useMutation(api.driving.take)
  const tellPark = useMutation(api.driving.park)
  const park = useMemo(
    () =>
      tellPark.withOptimisticUpdate((store, { at }) =>
        showAtOnce(store, ({ views }) =>
          views ? { views: { ...views, driving: at } } : {},
        ),
      ),
    [tellPark],
  )
  const [told, setTold] = useState<string | null>(null)
  const [isMoving, setMoving] = useState(false)
  useEffect(() => {
    if (!told) return
    const timer = setTimeout(() => setTold(null), NOTICE_SHOWN_MS)
    return () => clearTimeout(timer)
  }, [told])

  const move = useRide()?.move
  const seat = isSeat(move) ? move : null
  const there = game?.partner?.spot
  const theirMove = there?.place === 'town' ? there.gesture?.id : undefined
  const theirSeat = isSeat(theirMove) ? theirMove : null
  const latest = useRef(game)
  latest.current = game

  useEffect(() => {
    loose.add(bodywork)
    return () => void loose.delete(bodywork)
  }, [])

  useEffect(() => {
    if (parked) seen.park(parked)
  }, [parked?.x, parked?.z, parked?.turn])
  const partnerNow = there ? game?.partner?.now : undefined
  useEffect(() => {
    if (!partnerNow) return
    driver.now = partnerNow
    return () => {
      driver.now = () => null
    }
  }, [partnerNow])

  const [others, setOthers] = useState<ReadonlyArray<string>>([])
  useEffect(() => {
    const now = followOthers(game?.neighbours ?? [])
    if (now.join() !== others.join()) setOthers(now)
  })

  useEffect(() => {
    if (seat !== 'drive') return
    const save = (leaving: boolean) => {
      const { x, z, turn } = own
      park({ at: { x, z, turn }, leaving }).catch(() => undefined)
    }
    let saved = { x: own.x, z: own.z }
    const timer = setInterval(() => {
      if (Math.hypot(own.x - saved.x, own.z - saved.z) < 2) return
      saved = { x: own.x, z: own.z }
      save(false)
    }, SAVE_EVERY_MS)
    return () => {
      clearInterval(timer)
      save(true)
    }
  }, [seat, park])

  const getOut = () => {
    if (!seat) return
    const at = doorstep(seat, canStand)
    if (!at) return setTold('There is no room to open the door.')
    door()
    standAt(at)
  }

  const isFree = game?.doing.state === 'free'
  const isShared = seat !== null && seat === theirSeat && game?.outfit === 1
  useEffect(() => {
    if (seat && (!isFree || isShared))
      standAt(doorstep(seat, canStand) ?? walker)
  }, [seat, isFree, isShared])

  if (!game || !parked) return null
  const { partner, place, house, petAt, run } = game

  const sitDown = (id: SeatId) => {
    door()
    if (id === 'ride')
      return board({
        move: 'ride',
        go: () => {
          const { x, z, turn } = carNow()
          Object.assign(walker, { x, z, turn })
        },
      })
    const { x, z, turn } = carNow()
    Object.assign(own, { x, z, turn, speed: 0, steer: 0 })
    board({
      move: 'drive',
      keys: { KeyH: honks },
      go: ({ right, up, brake }, blocked, seconds) => {
        const hands = { gas: up, wheel: right, brake }
        const hard = drive(
          own,
          hands,
          {
            limit: limitFor(own),
            stop: mustStopFor(own, onFoot(latest.current), up),
            blocked,
          },
          seconds,
        )
        if (hard > SOFT_KNOCK_BELOW) bump(hard)
        seen.put(own, frameTime())
        Object.assign(walker, { x: own.x, z: own.z, turn: own.turn })
      },
    })
    setTold(
      isTouch()
        ? 'Push the stick up to drive, pull it down to brake and go back. Stop to get out.'
        : 'W drives, S goes back, Space brakes, A and D steer, H is the horn. Stop to get out with E.',
    )
  }
  const hasPet = petAt?.at === 'out' && petAt.userId === game.me._id
  const getIn = (id: SeatId) => () => {
    if (hasPet)
      return setTold(`Bring ${house.petName} home first. Cars are too loud.`)
    if (id === 'ride') return sitDown('ride')
    void run(() => take()).then((isMine) => {
      if (isMine && latest.current?.place === 'town') sitDown('drive')
    })
  }

  const bottles = count(sleep?.players[game.me._id]?.bag)
  const load = () =>
    void run(async () => {
      const { loaded, left } = await loadCar()
      clink(loaded)
      setTold(
        left > 0 || inCar + loaded >= TRUNK_HOLDS
          ? 'The car is full. Drive it to the bottle machine.'
          : `${inCar + loaded} of ${TRUNK_HOLDS} bottles are in the car.`,
      )
    })

  const spots: Array<Spot> = []
  if (place === 'town' && isFree && !isMoving) {
    const { x, z } = carNow()
    const spot = { group: 'car', name: CAR_NAME, x, z, y: 1.95, reach: 2.9 }
    if (!seat && bottles > 0 && inCar < TRUNK_HOLDS)
      spots.push({
        ...spot,
        id: 'car-load',
        label: bottles === 1 ? 'Put the bottle in' : 'Put the bottles in',
        run: load,
      })
    if (seat !== 'drive' && theirSeat !== 'drive')
      spots.push({
        ...spot,
        id: 'car-drive',
        label: seat ? 'Take the wheel' : 'Drive',
        run: getIn('drive'),
      })
    if (!seat && theirSeat !== 'ride')
      spots.push({
        ...spot,
        id: 'car-ride',
        label: theirSeat ? `Get in with ${partner?.name}` : 'Passenger seat',
        run: getIn('ride'),
      })
    if (seat)
      spots.push({ ...spot, id: 'car-out', label: 'Get out', run: getOut })
  }

  return {
    spots,
    alone: seat !== null,
    scenes: {
      town: (
        <>
          <Car
            at={carNow}
            driver={driverOf(seat, theirSeat)}
            bottles={inCar}
            isHeard={!isInCar(move) || seat !== null}
            onMoving={setMoving}
          />
          {others.map((id) => (
            <Car key={id} at={() => carOf(id)} driver="other" isTheirs />
          ))}
        </>
      ),
    },
    pins:
      seat || theirSeat === 'drive'
        ? []
        : [
            {
              id: 'car',
              name: CAR_NAME,
              Icon: inCar > 0 ? BottleIcon : CarIcon,
              ...(inCar > 0 && {
                detail: `${inCar} of ${TRUNK_HOLDS} bottles in it`,
              }),
              x: parked.x,
              z: parked.z,
              y: 5,
              run: () =>
                game.go('town', {
                  turn: parked.turn,
                  ...(doorstep('drive', canStand) ?? fromCar(parked, 1.3, 0)),
                }),
            },
          ],
    dash: seat && <Dash />,
    tricks:
      seat === 'drive'
        ? [
            ...(isMoving
              ? [{ id: 'brake', label: 'Brake', hold: pressBrake }]
              : []),
            { id: 'horn', label: 'Horn', isAlwaysShown: true, run: honks },
          ]
        : null,
    notice: told,
  }
}

const driverOf = (seat: SeatId | null, theirSeat: SeatId | null) =>
  seat === 'drive' ? 'me' : theirSeat === 'drive' ? 'other' : null
