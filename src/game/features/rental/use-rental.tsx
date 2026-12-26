import { useMutation } from 'convex/react'
import { lazy, useEffect, useMemo, useRef, useState } from 'react'
import { api } from '~/lib/api'
import {
  BAD_SPOTS,
  BRAND,
  FLEET,
  OWN_BIKE,
  KINDS,
  PER_MINUTE,
  STANDS,
  findVehicle,
  isInRow,
  isKind,
  isOwn,
  minutesCost,
  placeOf,
} from '../../../../convex/lib/rental'
import type {
  BadSpot,
  Kind,
  State,
  Vehicle,
} from '../../../../convex/lib/rental'
import type { Parking } from '../../../../convex/lib/driving'
import { loose } from '../../outdoors/obstacles'
import { besideTracks, closestOffTracks } from '../../outdoors/rails'
import { BikeIcon, ScooterIcon } from '../../ui/icons'
import { showAtOnce } from '../../use-current'
import { useHome } from '../../use-home'
import { useNow } from '../../use-now'
import type { Spot } from '../../world/spot'
import { board, canStand, standAt, useRide, walker } from '../../world/walker'
import { isTouch } from '../../touch'
import { knowsStreets, surfaceAt } from '../driving/roads'
import { onFoot } from '../driving/use-driving'
import type { Additions, FeatureGame } from '../feature'
import { handsFree } from '../feature'
import { featureItem } from '../index'
import { BIKE, whereStolen } from '../trouble/places'
import { BLOCKS, arrivalAt, awayFrom, besideIt } from './places'
import { follow, lastSeen, own } from './riders'
import { RIDES, mustStopFor, roll } from './roll'
import { bump, handedBack, ring, unlocked } from './sound'

const Parked = lazy(async () => ({ default: (await import('./scene')).Parked }))
const Ridden = lazy(async () => ({ default: (await import('./scene')).Ridden }))
const Rows = lazy(async () => ({ default: (await import('./scene')).Rows }))

const NOTICE_SHOWN_MS = 7_000
const SAVE_EVERY_MS = 20_000
const RIDE_FORGOTTEN_AFTER_MS = 5_000
const SOFT_KNOCK_BELOW = 1.2
const CAN_GET_OFF_BELOW = 0.4
const SAYS_STUCK_AFTER_S = 0.7
const SAYS_SO_AGAIN_AFTER_S = 9
const RINGS_BELL = { from: 2.2, every: 3_500 }
const UNLOCKING_HEARD_WITHIN_M = 14

const PARKED_RADIUS_M = 0.2
const THROWN_OFF_WITHIN_M = 3.9
const ROOM_BESIDE_YOU_M = 0.6

const near = (at: { x: number; z: number }) =>
  Math.hypot(at.x - walker.x, at.z - walker.z)

const ROLLS_INTO_RACK_M = 2.5

function whereToLeave(kind: Kind): Parking {
  const { x, z, turn } = OWN_BIKE
  if (kind === 'bike' && Math.hypot(own.x - x, own.z - z) < ROLLS_INTO_RACK_M)
    return { x, z, turn }
  return besideTracks(
    { x: own.x, z: own.z, turn: own.turn },
    RIDES[kind].long,
    canStand,
  )
}

function whereItEndsUp(kind: Kind): Parking {
  const thrown = near(own)
  if (thrown === 0 || thrown > THROWN_OFF_WITHIN_M) return whereToLeave(kind)
  const besideYou = closestOffTracks(
    { x: own.x, z: own.z, turn: own.turn },
    RIDES[kind].long,
    (x, z) => {
      const away = near({ x, z })
      return (
        away > ROOM_BESIDE_YOU_M && away < THROWN_OFF_WITHIN_M && canStand(x, z)
      )
    },
  )
  return besideYou ?? whereToLeave(kind)
}

function badSpotAt(at: Parking): BadSpot | null {
  if (!knowsStreets() || isInRow(at)) return null
  const surface = surfaceAt(at.x, at.z)
  const isEdge = [-1, 1].some(
    (side) =>
      surfaceAt(at.x + side, at.z) !== surface ||
      surfaceAt(at.x, at.z + side) !== surface,
  )
  if (surface === 'paved' || isEdge) return null
  return surface === 'street' ? 'street' : 'grass'
}

function finedText(spot: BadSpot, paid: number) {
  const { where, fine } = BAD_SPOTS[spot]
  if (paid === fine)
    return `You left it ${where}. ${BRAND} took €${fine} for that.`
  return paid > 0
    ? `You left it ${where}. ${BRAND} wanted €${fine} and took your last €${paid}.`
    : `You left it ${where}. ${BRAND} wanted €${fine}, but you have nothing.`
}

function stuckText(up: number) {
  if (isTouch())
    return `Something is in the way. ${up > 0 ? 'Pull the stick down and to one side.' : 'Push the stick up and to one side.'}`
  return `Something is in the way. Hold ${up > 0 ? 'S' : 'W'} and steer with A or D.`
}

export function useRental(game: FeatureGame | null): Additions | null {
  const state = useHome(
    'rental',
    game ? { householdId: game.house._id } : 'skip',
  )
  const trouble = useHome(
    'trouble',
    game ? { householdId: game.house._id } : 'skip',
  )
  const stolen = trouble?.bike
  const rent = useMutation(api.rental.rent)
  const tellPark = useMutation(api.rental.park)
  const myId = game?.me._id
  const park = useMemo(
    () =>
      tellPark.withOptimisticUpdate((store, { at, leaving }) =>
        showAtOnce(store, ({ views }) => {
          const ride = myId && views?.rental?.rides[myId]
          if (!views?.rental || !ride) return {}
          const { [myId]: _, ...rides } = views.rental.rides
          const rental: State = {
            parked: {
              ...views.rental.parked,
              ...(at && { [ride.id]: { ...at, at: Date.now() } }),
            },
            rides: leaving ? rides : views.rental.rides,
          }
          const { trouble } = views
          const bike = trouble?.bike
          if (!at || !isOwn(ride.id) || !bike?.back)
            return { views: { ...views, rental } }
          return {
            views: {
              ...views,
              rental,
              trouble: { ...trouble, bike: { ...bike, at } },
            },
          }
        }),
      ),
    [tellPark, myId],
  )
  const now = useNow()
  const [news, setNews] = useState<{ text: string } | null>(null)
  const tell = (text: string) => setNews({ text })
  const [isMoving, setMoving] = useState(false)
  useEffect(() => {
    if (!news) return
    const timer = setTimeout(() => setNews(null), NOTICE_SHOWN_MS)
    return () => clearTimeout(timer)
  }, [news])
  const latest = useRef(game)
  latest.current = game

  const move = useRide()?.move
  const riding = isKind(move) ? move : null
  const partnerId = game?.partner?.id
  const there = game?.partner?.spot
  const theirMove = there?.place === 'town' ? there.gesture?.id : undefined
  const theirs = isKind(theirMove) ? theirMove : null
  const partnerNow = there ? game?.partner?.now : undefined
  useEffect(
    () => (partnerNow ? follow('partner', partnerNow) : undefined),
    [partnerNow],
  )
  const neighbours = game?.neighbours ?? []
  useEffect(() => {
    const stops = neighbours.map(({ id, live, spot }) =>
      follow(id, () => live?.() ?? spot),
    )
    return () => stops.forEach((stop) => stop())
  }, [neighbours])

  const before = useRef(theirs)
  useEffect(() => {
    const had = before.current
    if (had === theirs) return
    before.current = theirs
    if (!there || latest.current?.place !== 'town') return
    const volume = Math.max(0, 1 - near(there) / UNLOCKING_HEARD_WITHIN_M) ** 2
    const kind = theirs ?? had
    if (volume > 0 && kind) (theirs ? unlocked : handedBack)(kind, volume)
  }, [theirs])

  const isMine = (id: string) => riding !== null && own.id === id
  const theirRide = partnerId ? state?.rides[partnerId] : undefined
  const isPushed = [game?.carrying, there?.carrying].includes(BIKE)
  const restsAt = (one: Vehicle, state: State): Vehicle | null => {
    if (!isOwn(one.id) || !stolen) return placeOf(state, one, now)
    const at = stolen.back && !isPushed ? whereStolen(stolen) : null
    return at && { ...one, ...at }
  }
  const parked: Array<Vehicle> = state
    ? [...FLEET, OWN_BIKE].flatMap((one) => {
        if (isMine(one.id)) return []
        if (theirRide?.id !== one.id) return restsAt(one, state) ?? []
        if (theirs) return []
        const last = game?.partner?.online && lastSeen('partner', one.kind)
        return [
          last
            ? besideTracks({ ...one, ...last }, RIDES[one.kind].long)
            : (restsAt(one, state) ?? one),
        ]
      })
    : []
  const standing = useRef(parked)
  standing.current = parked
  useEffect(() => {
    const solids = () =>
      standing.current
        .filter(({ id }) => id !== own.id || !isKind(latestMove.current))
        .map(({ kind, x, z, turn }) => ({
          x,
          z,
          turn,
          wide: PARKED_RADIUS_M,
          long: RIDES[kind].long,
        }))
    loose.add(solids)
    return () => void loose.delete(solids)
  }, [])
  const latestMove = useRef(move)
  latestMove.current = move

  const leftIn = useRef<BadSpot | null>(null)
  useEffect(() => {
    if (!riding) return
    leftIn.current = null
    const handBack = async (badSpot: BadSpot | null) => {
      const paid = await park({
        at: whereItEndsUp(riding),
        leaving: true,
        ...(badSpot && { badSpot }),
      })
      if (badSpot) tell(finedText(badSpot, paid))
    }
    let saved = { x: own.x, z: own.z }
    const timer = setInterval(() => {
      if (Math.hypot(own.x - saved.x, own.z - saved.z) < 2) return
      saved = { x: own.x, z: own.z }
      park({ at: whereToLeave(riding), leaving: false }).catch(() => undefined)
    }, SAVE_EVERY_MS)
    return () => {
      clearInterval(timer)
      setMoving(false)
      handBack(leftIn.current).catch(() => undefined)
    }
  }, [riding, park])

  const mine = myId ? state?.rides[myId] : undefined
  const isForgotten = mine !== undefined && !riding
  useEffect(() => {
    if (!isForgotten) return
    const timer = setTimeout(
      () => void park({ leaving: true }).catch(() => undefined),
      RIDE_FORGOTTEN_AFTER_MS,
    )
    return () => clearTimeout(timer)
  }, [isForgotten, park])

  const getOff = (badSpot: BadSpot | null) => () => {
    if (!riding) return
    const rest = whereToLeave(riding)
    const at = besideIt(rest, RIDES[riding].long, canStand)
    if (!at)
      return tell('There is no room to get off here. Roll a little further.')
    Object.assign(own, rest)
    leftIn.current = badSpot
    handedBack(riding)
    standAt(at)
  }

  const isFree = game?.doing.state === 'free'
  useEffect(() => {
    if (riding && !isFree)
      standAt(besideIt(own, RIDES[riding].long, canStand) ?? walker)
  }, [riding, isFree])

  if (!game || !state) return null
  const { place, house, petAt, run, carrying } = game

  const getOn = ({ id, kind, x, z, turn }: Vehicle) => {
    Object.assign(own, { id, x, z, turn, speed: 0, steer: 0 })
    let rang = -Infinity
    let stuck = 0
    unlocked(kind)
    board({
      move: kind,
      speed: () => Math.abs(own.speed),
      go: ({ right, up }, blocked, seconds) => {
        const stop = mustStopFor(
          kind,
          own,
          onFoot(latest.current, (id) => !isKind(id)),
          up,
        )
        const at = performance.now()
        if (
          stop &&
          own.speed > RINGS_BELL.from &&
          at - rang > RINGS_BELL.every
        ) {
          rang = at
          ring()
        }
        const hard = roll(
          kind,
          own,
          { gas: up, wheel: right },
          { surface: surfaceAt(own.x, own.z), stop, blocked },
          seconds,
        )
        if (hard > SOFT_KNOCK_BELOW) bump(hard)
        stuck = up !== 0 && Math.abs(own.speed) < 0.05 ? stuck + seconds : 0
        if (stuck > SAYS_STUCK_AFTER_S) {
          stuck -= SAYS_SO_AGAIN_AFTER_S
          tell(stop ? 'Somebody is in the way.' : stuckText(up))
        }
        Object.assign(walker, { x: own.x, z: own.z, turn: own.turn })
        setMoving(Math.abs(own.speed) > CAN_GET_OFF_BELOW)
      },
    })
    tell(
      isTouch()
        ? 'Push the stick up to go, pull it down to brake and push back. Stop to get off.'
        : 'W goes, S brakes and pushes back, A and D steer. Stop to get off with E.',
    )
  }
  const take = (one: Vehicle) => () => {
    if (petAt?.at === 'out' && petAt.userId === game.me._id)
      return tell(
        `Bring ${house.petName} home first. Nothing with four legs keeps up with this.`,
      )
    if (one.kind === 'e-scooter' && !handsFree(carrying))
      return tell(
        'A scooter takes both hands. An e-bike has a basket for that.',
      )
    if (carrying && featureItem(carrying)?.beside)
      return tell('That does not fit in the basket.')
    void run(() => rent({ id: one.id })).then((isRented) => {
      if (isRented && latest.current?.place === 'town' && near(one) < 5)
        getOn(one)
    })
  }

  const spots: Array<Spot> = []
  if (place === 'town' && isFree) {
    if (!riding)
      for (const one of parked) {
        const { name, unlock } = KINDS[one.kind]
        const isMyBike = isOwn(one.id)
        spots.push({
          id: `rental-${one.id}`,
          x: one.x,
          z: one.z,
          y: 1.35,
          reach: 1.25,
          away: (you) => awayFrom(one, RIDES[one.kind].long, you),
          ...(isMyBike && {
            group: 'own-bike',
            name: 'Your bike',
          }),
          label: isMyBike
            ? 'Ride your bike'
            : `Rent the ${name.toLowerCase()}, €${unlock} + €${PER_MINUTE}/min`,
          run: take(one),
        })
      }
    else if (!isMoving) {
      const badSpot =
        riding !== 'bike' && badSpotAt(own) && badSpotAt(whereToLeave(riding))
      const bad = badSpot && BAD_SPOTS[badSpot]
      spots.push({
        id: 'rental-off',
        group: 'ride',
        name: riding === 'bike' ? 'Your bike' : KINDS[riding].name,
        x: own.x,
        z: own.z,
        y: 1.95,
        reach: 2,
        label: bad
          ? `Leave it ${bad.where}, €${bad.fine} fine`
          : riding === 'bike'
            ? 'Get off'
            : 'Get off and hand it back',
        run: getOff(badSpot || null),
      })
    }
  }

  const closest = STANDS.reduce((best, one) =>
    near(one) < near(best) ? one : best,
  )
  const Icon = riding === 'e-scooter' ? ScooterIcon : BikeIcon
  const rented = riding && findVehicle(own.id)
  const myBike = parked.find(({ id }) => isOwn(id))
  const isMyBikeOut =
    myBike && !stolen && (myBike.x !== OWN_BIKE.x || myBike.z !== OWN_BIKE.z)
  return {
    spots,
    alone: riding !== null,
    blocks: { town: BLOCKS },
    scenes: {
      town: (
        <>
          <Rows />
          {parked.map((one) => (
            <Parked key={one.id} {...one} />
          ))}
          {riding && (
            <Ridden key={riding} who="you" kind={riding} carrying={carrying} />
          )}
          {[
            { id: 'partner', spot: there ?? null },
            ...neighbours.map(({ id, spot }) => ({ id, spot })),
          ].map(({ id, spot }) => {
            const kind = spot?.gesture?.id
            return (
              spot?.place === 'town' &&
              isKind(kind) && (
                <Ridden
                  key={id}
                  who={id}
                  kind={kind}
                  carrying={'carrying' in spot ? spot.carrying : null}
                />
              )
            )
          })}
        </>
      ),
    },
    pins: riding
      ? []
      : [
          {
            id: 'rental',
            name: 'E-bikes and e-scooters',
            detail: 'For rent',
            Icon: BikeIcon,
            x: closest.x,
            z: closest.z,
            y: 4,
            run: () => game.go('town', arrivalAt(closest, game.outfit)),
          },
          ...(isMyBikeOut
            ? [
                {
                  id: 'rental-own',
                  name: 'Your bike',
                  detail: 'Where you left it',
                  Icon: BikeIcon,
                  x: myBike.x,
                  z: myBike.z,
                  run: () =>
                    game.go(
                      'town',
                      besideIt(myBike, RIDES.bike.long, () => true)!,
                    ),
                },
              ]
            : []),
        ],
    inHand: rented
      ? {
          name: riding === 'bike' ? 'Your bike' : KINDS[rented.kind].name,
          hint:
            riding === 'bike'
              ? 'Stop to get off.'
              : `€${
                  KINDS[rented.kind].unlock +
                  minutesCost(mine?.since ?? now, now)
                } so far`,
          Icon,
          inBag: carrying !== null,
        }
      : null,
    notice: news?.text ?? null,
  }
}
