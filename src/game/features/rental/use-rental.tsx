import { useMutation } from 'convex/react'
import { lazy, useEffect, useMemo, useRef, useState } from 'react'
import { api } from '~/lib/api'
import { formatGameSpan } from '~/lib/format'
import {
  BAD_SPOTS,
  FLEET,
  OWN_BIKE,
  KINDS,
  PER_HOUR,
  STANDS,
  findVehicle,
  isInRow,
  kindOf,
  isOwn,
  costOf,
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
import {
  board,
  canStand,
  mover,
  standAt,
  useRide,
  walker,
} from '../../world/walker'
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
import { TRICKS, TRICK_IDS, flies, isOver } from './tricks'
import type { Trick, TrickId } from './tricks'
import { hold } from '../moves/movement'
import { bump, handedBack, ring, unlocked } from './sound'

const Parked = lazy(async () => ({ default: (await import('./scene')).Parked }))
const Ridden = lazy(async () => ({ default: (await import('./scene')).Ridden }))
const Rows = lazy(async () => ({ default: (await import('./scene')).Rows }))

const NOTICE_SHOWN_MS = 7_000
const SAVE_EVERY_MS = 8_000
const TRUSTS_EYES_MS = 3_000
const RIDE_FORGOTTEN_AFTER_MS = 5_000
const ENDS_TRICKS_BELOW = 1.2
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

type Bill = { cost: number; fine: number }
const said = ({ cost, fine }: Bill) =>
  fine > 0 ? `€${cost} and a €${fine} fine` : `€${cost}`

function givesBack(cost: number, badSpot: BadSpot | null) {
  const bad = badSpot && BAD_SPOTS[badSpot]
  return bad
    ? `Leave it ${bad.where}, €${cost} and a €${bad.fine} fine`
    : `Give it back, €${cost}`
}

function stuckText(up: number) {
  if (isTouch())
    return `Something is in the way. ${up > 0 ? 'Pull the stick down and to one side.' : 'Push the stick up and to one side.'}`
  return `Something is in the way. Hold ${up > 0 ? 'S' : 'W'} and steer with A or D.`
}

const iconOf = (kind: Kind) => (kind === 'e-scooter' ? ScooterIcon : BikeIcon)
const nameOf = ({ kind }: Pick<Vehicle, 'kind'>) =>
  KINDS[kind].name.toLowerCase()

const wentBack = (kind: Kind, bill: Bill) =>
  `The ${nameOf({ kind })} went back for ${said(bill)}.`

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
  const riding = kindOf(move)
  const partnerId = game?.partner?.id
  const there = game?.partner?.spot
  const theirMove = there?.place === 'town' ? there.gesture?.id : undefined
  const theirs = kindOf(theirMove)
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
        const last = lastSeen('partner', one.kind)
        return [
          last && now - last.at < TRUSTS_EYES_MS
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
        .filter(({ id }) => id !== own.id || !kindOf(latestMove.current))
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

  const trick = useRef<Trick | null>(null)
  const mine = myId ? state?.rides[myId] : undefined
  const ending = useRef<{ badSpot: BadSpot | null; bill: Bill } | null>(null)
  useEffect(() => {
    if (!riding) return
    ending.current = null
    const leave = async (badSpot?: BadSpot | null) => {
      if (ending.current && riding !== 'bike')
        tell(wentBack(riding, ending.current.bill))
      await park({
        at: whereItEndsUp(riding),
        leaving: riding === 'bike' || ending.current !== null,
        ...(badSpot && { badSpot }),
      })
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
      leave(ending.current?.badSpot).catch(() => undefined)
    }
  }, [riding, park])

  const isForgotten = mine !== undefined && isOwn(mine.id) && !riding
  useEffect(() => {
    if (!isForgotten) return
    const timer = setTimeout(
      () => void park({ leaving: true }).catch(() => undefined),
      RIDE_FORGOTTEN_AFTER_MS,
    )
    return () => clearTimeout(timer)
  }, [isForgotten, park])

  const getOff = (gives: typeof ending.current) => () => {
    if (!riding) return
    const rest = whereToLeave(riding)
    const at = besideIt(rest, RIDES[riding].long, canStand)
    if (!at)
      return tell('There is no room to get off here. Roll a little further.')
    Object.assign(own, rest)
    ending.current = gives
    handedBack(riding)
    standAt(at)
  }

  const isFree = game?.doing.state === 'free'
  useEffect(() => {
    if (riding && !isFree)
      standAt(besideIt(own, RIDES[riding].long, canStand) ?? walker)
  }, [riding, isFree])

  if (!game || !state) return null
  const { place, house, petAt, run, carrying, partner } = game

  const mineNow = mine && !isOwn(mine.id) ? findVehicle(mine.id) : undefined
  const soFar = mineNow ? costOf(mine!.since, now) : 0
  const billFor = (badSpot: BadSpot | null): Bill => {
    const cost = Math.min(house.wallet, soFar)
    const fine = badSpot ? BAD_SPOTS[badSpot].fine : 0
    return { cost, fine: Math.min(house.wallet - cost, fine) }
  }
  const oldOne = parked.find(({ id }) => id === mineNow?.id)
  const leftAt = oldOne ? badSpotAt(oldOne) : null
  const show = (kind: Kind, id: TrickId) => {
    if (trick.current) return
    if (own.speed < TRICKS[id].faster) return tell('Tricks need more speed.')
    trick.current = { id, count: 0, time: 0 }
    hold(mover, `${kind}+${id}`)
  }
  const getOn = ({ id, kind, x, z, turn }: Vehicle) => {
    Object.assign(own, { id, x, z, turn, speed: 0, steer: 0 })
    trick.current = null
    let rang = -Infinity
    let stuck = 0
    unlocked(kind)
    board({
      move: kind,
      speed: () => Math.abs(own.speed),
      keys: Object.fromEntries(
        TRICK_IDS.map((id) => [TRICKS[id].key, () => show(kind, id)]),
      ),
      go: ({ right, up }, blocked, seconds) => {
        const stop = mustStopFor(
          kind,
          own,
          onFoot(latest.current, (id) => !kindOf(id)),
          up,
        )
        const at = performance.now()
        const doing = trick.current
        const inTheAir = doing !== null && flies(doing.id)
        if (
          stop &&
          own.speed > RINGS_BELL.from &&
          at - rang > RINGS_BELL.every
        ) {
          rang = at
          ring()
        }
        const { speed } = own
        const hard = roll(
          kind,
          own,
          inTheAir
            ? { gas: 0, wheel: 0 }
            : { gas: up, wheel: right * (doing?.id === 'hands' ? 0.4 : 1) },
          {
            surface: surfaceAt(own.x, own.z),
            stop: stop && !inTheAir,
            blocked,
          },
          seconds,
        )
        if (hard > SOFT_KNOCK_BELOW) bump(hard)
        if (inTheAir && hard === 0) own.speed = speed
        if (doing) {
          doing.time += seconds
          const isTooSlow = Math.abs(own.speed) < ENDS_TRICKS_BELOW
          if (isOver(doing) || (!inTheAir && (stop || isTooSlow || hard > 0))) {
            trick.current = null
            hold(mover, kind)
          }
        }
        stuck = up !== 0 && Math.abs(own.speed) < 0.05 ? stuck + seconds : 0
        if (stuck > SAYS_STUCK_AFTER_S) {
          stuck -= SAYS_SO_AGAIN_AFTER_S
          tell(stop ? 'Somebody is in the way.' : stuckText(up))
        }
        Object.assign(walker, { x: own.x, z: own.z, turn: own.turn })
        setMoving(Math.abs(own.speed) > CAN_GET_OFF_BELOW)
      },
    })
    const howTo = isTouch()
      ? 'Push the stick up to go, pull it down to brake and push back. Stop to get off.'
      : 'W goes, S brakes and pushes back, A and D steer. Stop to get off with E.'
    tell(
      mineNow && mineNow.id !== id
        ? `${wentBack(mineNow.kind, billFor(leftAt))} ${howTo}`
        : howTo,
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
    void run(() =>
      rent({ id: one.id, ...(leftAt && { badSpot: leftAt }) }),
    ).then((isRented) => {
      if (isRented && latest.current?.place === 'town' && near(one) < 5)
        getOn(one)
    })
  }

  const giveBack = async (one: Vehicle, badSpot: BadSpot | null) => {
    handedBack(one.kind)
    const { x, z, turn } = one
    await run(async () => {
      await park({
        at: { x, z, turn },
        leaving: true,
        ...(badSpot && { badSpot }),
      })
      tell(wentBack(one.kind, billFor(badSpot)))
    })
  }

  const rentLabel = (one: Vehicle) => {
    if (mineNow) {
      const takes = isOwn(one.id) ? 'Ride your bike' : 'Rent this one'
      const goes = `the ${nameOf(mineNow)} goes back for`
      return `${takes}, ${goes} ${said(billFor(leftAt))}`
    }
    if (isOwn(one.id)) return 'Ride your bike'
    const price = `€${PER_HOUR} an hour`
    return theirRide?.id === one.id && partner
      ? `Take over ${partner.name}’s ${nameOf(one)}, ${price}`
      : `Rent the ${nameOf(one)}, ${price}`
  }

  const spots: Array<Spot> = []
  if (place === 'town' && isFree) {
    if (!riding)
      for (const one of parked) {
        const here = {
          x: one.x,
          z: one.z,
          y: 1.35,
          reach: 1.25,
          away: (you: { x: number; z: number }) =>
            awayFrom(one, RIDES[one.kind].long, you),
        }
        if (one.id === mineNow?.id) {
          const yours = {
            ...here,
            group: 'rental-yours',
            name: `Your ${nameOf(one)}`,
          }
          const badSpot = badSpotAt(one)
          spots.push(
            { ...yours, id: 'rental-on', label: 'Ride on', run: take(one) },
            {
              ...yours,
              id: 'rental-back',
              label: givesBack(soFar, badSpot),
              run: () => void giveBack(one, badSpot),
            },
          )
          continue
        }
        const isMyBike = isOwn(one.id)
        const isPartners = theirRide?.id === one.id && partner?.online
        spots.push({
          ...here,
          id: `rental-${one.id}`,
          ...(isMyBike && {
            group: 'own-bike',
            name: 'Your bike',
          }),
          ...(isPartners && !isMyBike
            ? {
                label: `Rented by ${partner.name}`,
                run: () =>
                  tell(`${partner.name} has not given this one back yet.`),
              }
            : {
                label: rentLabel(one),
                run: take(one),
              }),
        })
      }
    else if (!isMoving) {
      const off = {
        group: 'ride',
        name: riding === 'bike' ? 'Your bike' : KINDS[riding].name,
        x: own.x,
        z: own.z,
        y: 1.95,
        reach: 2,
      }
      spots.push({
        ...off,
        id: 'rental-off',
        label: 'Get off',
        run: getOff(null),
      })
      if (mineNow) {
        const badSpot = badSpotAt(own) && badSpotAt(whereToLeave(riding))
        spots.push({
          ...off,
          id: 'rental-back',
          label: givesBack(soFar, badSpot),
          run: getOff({ badSpot, bill: billFor(badSpot) }),
        })
      }
    }
  }

  const closest = STANDS.reduce((best, one) =>
    near(one) < near(best) ? one : best,
  )
  const yourRental = parked.find(({ id }) => id === mineNow?.id)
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
            const kind = kindOf(spot?.gesture?.id)
            return (
              spot?.place === 'town' &&
              kind && (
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
          ...(yourRental
            ? [
                {
                  id: 'rental-yours',
                  name: `Your ${nameOf(yourRental)}`,
                  detail: 'The timer is running',
                  Icon: iconOf(yourRental.kind),
                  x: yourRental.x,
                  z: yourRental.z,
                  strong: true,
                  run: () =>
                    game.go(
                      'town',
                      besideIt(
                        yourRental,
                        RIDES[yourRental.kind].long,
                        () => true,
                      )!,
                    ),
                },
              ]
            : []),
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
          hint: 'Space hops, F is a wheelie, G spins, H is hands up. Stop to get off.',
          Icon: iconOf(rented.kind),
          inBag: carrying !== null,
        }
      : null,
    meter: mineNow
      ? {
          label: `Rented ${nameOf(mineNow)}, time and price so far`,
          Icon: iconOf(mineNow.kind),
          time: formatGameSpan(now - mine!.since),
          price: `€${soFar}`,
        }
      : null,
    tricks:
      riding && isMoving
        ? TRICK_IDS.map((id) => ({
            id,
            label: TRICKS[id].name,
            run: () => show(riding, id),
          }))
        : null,
    notice: news?.text ?? null,
  }
}
