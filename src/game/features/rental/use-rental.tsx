import { useMutation } from 'convex/react'
import { lazy, useEffect, useMemo, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import {
  BAD_SPOTS,
  BRAND,
  FLEET,
  KINDS,
  PER_MINUTE,
  STANDS,
  findVehicle,
  isInRow,
  isKind,
  minutesCost,
  placeOf,
} from '../../../../convex/lib/rental'
import type { BadSpot, State, Vehicle } from '../../../../convex/lib/rental'
import { loose } from '../../outdoors/obstacles'
import { BikeIcon, ScooterIcon } from '../../ui/icons'
import { showAtOnce } from '../../use-current'
import { useHome } from '../../use-home'
import { useNow } from '../../use-now'
import type { Spot } from '../../world/spot'
import { board, canStand, standAt, useRide, walker } from '../../world/walker'
import { knowsStreets, surfaceAt } from '../driving/roads'
import { onFoot } from '../driving/use-driving'
import type { Additions, FeatureGame } from '../feature'
import { handsFree } from '../feature'
import { featureItem } from '../index'
import { BLOCKS, arrivalAt, awayFrom, besideIt } from './places'
import { follow, lastSeen, own } from './riders'
import { RIDES, mustStopFor, roll } from './roll'
import { bump, handedBack, ring, unlocked } from './sound'

const Parked = lazy(async () => ({ default: (await import('./scene')).Parked }))
const Ridden = lazy(async () => ({ default: (await import('./scene')).Ridden }))
const Rows = lazy(async () => ({ default: (await import('./scene')).Rows }))

const NOTICE_SHOWN_MS = 7_000
/** On the way, the server hears about it this often. */
const SAVE_EVERY_MS = 20_000
/** A ride that nobody is on any more is over after this. */
const RIDE_FORGOTTEN_AFTER_MS = 5_000
/** Knocks softer than this make no sound, in metres a second. */
const SOFT_KNOCK_BELOW = 1.2
/** Slower than this you can get off, in metres a second. */
const CAN_GET_OFF_BELOW = 0.4
/** Rings for somebody in the way only from this speed on, and not all the time. */
const RINGS_BELL = { from: 2.2, every: 3_500 }
/** From how far away you hear your partner unlock one. */
const UNLOCKING_HEARD_WITHIN_M = 14

/** Half of what is solid about one that is parked, in metres. */
const PARKED_RADIUS_M = 0.2

const near = (at: { x: number; z: number }) =>
  Math.hypot(at.x - walker.x, at.z - walker.z)

/**
 * Whether leaving yours where it stands now costs a fine, and which one.
 * The kerb is good enough, and so is the bit of earth around a tree.
 */
function badSpotHere(): BadSpot | null {
  if (!knowsStreets() || isInRow(own)) return null
  const surface = surfaceAt(own.x, own.z)
  const isEdge = [-1, 1].some(
    (side) =>
      surfaceAt(own.x + side, own.z) !== surface ||
      surfaceAt(own.x, own.z + side) !== surface,
  )
  if (surface === 'paved' || isEdge) return null
  return surface === 'street' ? 'street' : 'grass'
}

/** What you read after leaving it there. */
function finedText(spot: BadSpot, paid: number) {
  const { where, fine } = BAD_SPOTS[spot]
  if (paid === fine)
    return `You left it ${where}. ${BRAND} took €${fine} for that.`
  return paid > 0
    ? `You left it ${where}. ${BRAND} wanted €${fine} and took your last €${paid}.`
    : `You left it ${where}. ${BRAND} wanted €${fine}, but you have nothing.`
}

export function useRental(game: FeatureGame | null): Additions | null {
  const state = useHome(
    'rental',
    game ? { householdId: game.house._id } : 'skip',
  )
  const rent = useMutation(api.rental.rent)
  const tellPark = useMutation(api.rental.park)
  const myId = game?.me._id
  const park = useMemo(
    () =>
      // It stays where you left it while the server hears about it.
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
          return { views: { ...views, rental } }
        }),
      ),
    [tellPark, myId],
  )
  const now = useNow()
  const [told, setTold] = useState<string | null>(null)
  const [isMoving, setMoving] = useState(false)
  useEffect(() => {
    if (!told) return
    const timer = setTimeout(() => setTold(null), NOTICE_SHOWN_MS)
    return () => clearTimeout(timer)
  }, [told])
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
    if (before.current === theirs) return
    before.current = theirs
    if (!there || latest.current?.place !== 'town') return
    const volume = Math.max(0, 1 - near(there) / UNLOCKING_HEARD_WITHIN_M) ** 2
    if (volume > 0) (theirs ? unlocked : handedBack)(volume)
  }, [theirs])

  const isMine = (id: string) => riding !== null && own.id === id
  const theirRide = partnerId ? state?.rides[partnerId] : undefined
  /** Everything that stands about, with nobody on it. */
  const parked: Array<Vehicle> = state
    ? FLEET.flatMap((one) => {
        if (isMine(one.id)) return []
        if (theirRide?.id !== one.id) return [placeOf(state, one, now)]
        if (theirs) return []
        // They have just got off, and the server does not know where yet.
        const last = lastSeen('partner', one.kind)
        return [last ? { ...one, ...last } : placeOf(state, one, now)]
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

  /** Set by getting off. Whoever dies on the way pays no fine for it. */
  const leftIn = useRef<BadSpot | null>(null)
  useEffect(() => {
    if (!riding) return
    leftIn.current = null
    const whereItIs = () => ({ x: own.x, z: own.z, turn: own.turn })
    const handBack = async (badSpot: BadSpot | null) => {
      const paid = await park({
        at: whereItIs(),
        leaving: true,
        ...(badSpot && { badSpot }),
      })
      if (badSpot) setTold(finedText(badSpot, paid))
    }
    let saved = { x: own.x, z: own.z }
    const timer = setInterval(() => {
      if (Math.hypot(own.x - saved.x, own.z - saved.z) < 2) return
      saved = { x: own.x, z: own.z }
      park({ at: whereItIs(), leaving: false }).catch(() => undefined)
    }, SAVE_EVERY_MS)
    return () => {
      clearInterval(timer)
      setMoving(false)
      handBack(leftIn.current).catch(() => undefined)
    }
  }, [riding, park])

  // The page was closed on the way, and the minutes would go on for ever.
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
    const at = besideIt(own, RIDES[riding].long, canStand)
    if (!at) return setTold('There is no room to get off here.')
    leftIn.current = badSpot
    handedBack()
    standAt(at)
  }

  // Nobody rides on who has just died, or has to go somewhere else.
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
    unlocked()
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
        Object.assign(walker, { x: own.x, z: own.z, turn: own.turn })
        setMoving(Math.abs(own.speed) > CAN_GET_OFF_BELOW)
      },
    })
    setTold(
      'W goes, S brakes and pushes back, A and D steer. Stop to get off with E.',
    )
  }
  const take = (one: Vehicle) => () => {
    if (petAt?.at === 'out' && petAt.userId === game.me._id)
      return setTold(
        `Bring ${house.petName} home first. Nothing with four legs keeps up with this.`,
      )
    if (one.kind === 'e-scooter' && !handsFree(carrying))
      return setTold(
        'A scooter takes both hands. An e-bike has a basket for that.',
      )
    if (carrying && featureItem(carrying)?.beside)
      return setTold('That does not fit in the basket.')
    void run(() => rent({ id: one.id })).then((isRented) => {
      // You may have walked away meanwhile. Then the ride ends by itself.
      if (isRented && latest.current?.place === 'town' && near(one) < 5)
        getOn(one)
    })
  }

  const spots: Array<Spot> = []
  if (place === 'town' && isFree) {
    if (!riding)
      for (const one of parked) {
        const { name, unlock } = KINDS[one.kind]
        spots.push({
          id: `rental-${one.id}`,
          x: one.x,
          z: one.z,
          y: 1.35,
          reach: 1.25,
          away: (you) => awayFrom(one, RIDES[one.kind].long, you),
          label: `Rent the ${name.toLowerCase()}, €${unlock} + €${PER_MINUTE}/min`,
          run: take(one),
        })
      }
    else if (!isMoving) {
      const badSpot = badSpotHere()
      const bad = badSpot && BAD_SPOTS[badSpot]
      spots.push({
        id: 'rental-off',
        group: 'ride',
        name: KINDS[riding].name,
        x: own.x,
        z: own.z,
        y: 1.95,
        reach: 2,
        label: bad
          ? `Leave it ${bad.where}, €${bad.fine} fine`
          : 'Get off and hand it back',
        run: getOff(badSpot),
      })
    }
  }

  const closest = STANDS.reduce((best, one) =>
    near(one) < near(best) ? one : best,
  )
  const Icon = riding === 'e-scooter' ? ScooterIcon : BikeIcon
  const rented = riding && findVehicle(own.id)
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
        ],
    inHand: rented
      ? {
          name: KINDS[rented.kind].name,
          hint: `€${
            KINDS[rented.kind].unlock + minutesCost(mine?.since ?? now, now)
          } so far`,
          Icon,
          // Goes before what lies in the basket.
          inBag: carrying !== null,
        }
      : null,
    notice: told,
  }
}
