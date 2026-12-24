import { useMutation, useQuery } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { lazy, useEffect, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import {
  BAGS,
  BOTTLE_SPOTS,
  CAR_REACH_M,
  FINDS,
  BOTTLE_MACHINE,
  TRUNK_HOLDS,
  bagFor,
  bottlesAt,
  count,
  energyLevel,
  findsFor,
  isNear,
  isTired,
  roomOn,
  worth,
} from '../../../../convex/lib/sleep'
import { isHere } from '../../../../convex/lib/arrivals'
import { KINDS, isKind } from '../../../../convex/lib/rental'
import { isWalking } from '../../../../convex/lib/sleepwalk'
import { BikeIcon, BottleIcon, BoxIcon, CarIcon } from '../../ui/icons'
import { useNow } from '../../use-now'
import { SHARED_PLACES } from '../../world/levels'
import type { Spot } from '../../world/spot'
import { useRide, walker } from '../../world/walker'
import { carNow } from '../driving/car'
import { BOTTLE_BAGS, handsFree, isBottleBag } from '../feature'
import type { Additions, FeatureGame, MapPin } from '../feature'
import { clink } from './clink'
import { formatCents } from './money'
import { FRONT_DOOR } from '../../outdoors/places'
import { PILES, blocksOf } from './places'
import { Asleep, Morning, Tired } from './sheets'
import { YawnIcon } from './yawn-icon'
import { useHome } from '../../use-home'

const Town = lazy(() => import('./town'))
const Bedside = lazy(() => import('./bedside'))

const NOTICE_MS = 4_000
/** Long enough to reach the ground and come up again. */
const BEND_MS = 900
const MAX_PINS = 3
/** From this many metres on, a gift is not near home. */
const GIFT_IS_FAR_FROM_M = 150
/** From the saddle, the bottles only have to be close to it, in metres. */
const REACH_FROM_SADDLE_M = 2.6
/** The machine is larger, and getting off in front of it costs a fine. */
const AT_MACHINE = { foot: 3, saddle: 5 }
/** What you can do without getting off is offered together with getting off. */
const SPOTS_WITHOUT_GETTING_OFF = { group: 'ride', aboard: true }

export type SleepState = NonNullable<
  FunctionReturnType<typeof api.sleep.current>
>

export function useSleep(game: FeatureGame | null): Additions | null {
  const now = useNow()
  const home = game ? { householdId: game.house._id } : 'skip'
  const state = useHome('sleep', home)
  const goToBed = useMutation(api.sleep.goToBed)
  const wake = useMutation(api.sleep.wake)
  const wakePartner = useMutation(api.sleep.wakePartner)
  const collect = useMutation(api.sleep.collect)
  const cashIn = useMutation(api.sleep.cashIn)
  const pickUp = useMutation(api.sleep.pickUp)
  const openPile = useMutation(api.sleep.openPile)
  const times = useHome('players', home)

  const asleep = game?.doing.state === 'asleep'
  const [view, setView] = useState<'morning' | 'tired'>('morning')
  const meanwhile = useQuery(
    api.sleep.meanwhile,
    game && (asleep || (game.isOpen && view === 'morning')) ? home : 'skip',
  )
  const [said, setSaid] = useState<string | null>(null)
  useEffect(() => {
    if (!said) return
    const timer = setTimeout(() => setSaid(null), NOTICE_MS)
    return () => clearTimeout(timer)
  }, [said])

  const latest = useRef(game)
  latest.current = game
  const { place, carrying } = game ?? {}
  const lying = game?.seat?.id.startsWith('bed-') ?? false

  // However you fell asleep, you are in your own bed until you wake up.
  useEffect(() => {
    const game = latest.current
    if (!asleep || !game) return
    setView('morning')
    game.open()
    if (game.place !== 'flat') game.go('flat', { x: -4.9, z: -2.6, turn: 0 })
    else if (!lying) game.sit('bed')
  }, [asleep, place, lying])
  const mine = game && state?.players[game.me._id]
  const wasAsleep = useRef(false)
  const worthTelling = useRef(false)
  worthTelling.current = Boolean(mine?.pile?.length || meanwhile?.length)
  useEffect(() => {
    const woke = wasAsleep.current && !asleep
    wasAsleep.current = asleep
    const game = latest.current
    if (!woke || !game) return
    setView('morning')
    // Jail and death have something of their own to show.
    if (game.doing.state !== 'free' || !worthTelling.current) game.close()
    if (game.doing.state === 'free') game.getUp()
  }, [asleep])

  // The bag is for the street. Indoors it would keep your hands full.
  const bottles = count(mine?.bag)
  const bag = BOTTLE_BAGS[bagFor(bottles)]
  const move = useRide()?.move
  const ride = isKind(move) ? move : null
  useEffect(() => {
    const game = latest.current
    if (!game) return
    const { carrying } = game
    const isMine = isBottleBag(carrying)
    if (place === 'town' && bottles > 0) {
      // A larger one takes the place of the one that got full.
      if (carrying !== bag && (!carrying || isMine)) game.carry(bag)
    } else if ((place === 'flat' || bottles === 0) && isMine) game.carry(null)
  }, [place, bottles, bag])

  const partner = game?.partner ?? null
  const partnerAsleep = partner?.doing.state === 'asleep'
  const partnerName = partner?.name
  useEffect(() => {
    if (partnerAsleep && partnerName)
      setSaid(`${partnerName} is asleep. Find them something in town.`)
  }, [partnerAsleep, partnerName])

  if (!game || !state) return null
  const { run, outfit } = game
  const timesOf = (id: string | undefined) =>
    times?.find(({ _id }) => _id === id)
  const energy = energyLevel(
    mine?.energy,
    timesOf(game.me._id)?.asleepSince,
    now,
  )
  const free = game.doing.state === 'free'
  const pile = mine?.pile ?? []
  const theirs = partner && state.players[partner.id]
  const finds = partnerAsleep
    ? findsFor(timesOf(partner?.id)?.asleepSince, theirs?.found, now)
    : []
  const clusters = BOTTLE_SPOTS.map((spot, index) => ({
    ...spot,
    index,
    bottles: bottlesAt(index, state.emptyUntil[index], now),
  })).filter((one) => one.bottles.length > 0)

  const inCar = count(state.trunk)
  const hasCar = isHere(game.house.arrived, 'driving')
  const room = roomOn(ride ?? undefined)
  const isFull = bottles >= room
  /** Whether it is within reach, for the list on a bike or a scooter. */
  const inReach = (at: { x: number; z: number }, reach: number) =>
    !ride || isNear(walker, at, reach)
  const isCarHere = inCar > 0 && isNear(carNow(), BOTTLE_MACHINE, CAR_REACH_M)
  const toReturn = bottles + (isCarHere ? inCar : 0)
  const total = worth(mine?.bag) + worth(state.trunk)

  /** Bends down, and tells what came of it. */
  const reach = async (move: () => Promise<string>) => {
    // A pose would throw you off what you ride.
    if (!ride) {
      game.pose('bend')
      setTimeout(() => latest.current?.pose(null), BEND_MS)
    }
    await run(async () => setSaid(await move()))
  }
  const spots: Array<Spot> = []
  if (place === 'flat' && free) {
    spots.push({
      ...SHARED_PLACES.bed,
      ...(lying && game.seat && { x: game.seat.x, z: game.seat.z }),
      id: 'sleep',
      label: 'Sleep',
      run: () => void run(() => goToBed()),
    })
    if (partnerAsleep && partner?.online)
      spots.push({
        ...SHARED_PLACES.bed,
        ...(lying && game.seat && { x: game.seat.x, z: game.seat.z }),
        id: 'wake',
        label: `Wake ${partner.name}`,
        run: () => void run(() => wakePartner()),
      })
    if (pile.length > 0 && !lying)
      spots.push({
        ...PILES[outfit],
        id: 'pile',
        y: 0.9,
        reach: 1,
        label: 'For you',
        run: () => {
          setView('morning')
          game.open()
        },
      })
  }
  if (place === 'town' && free) {
    if (handsFree(carrying))
      for (const { index, x, z } of clusters) {
        if (!inReach({ x, z }, REACH_FROM_SADDLE_M)) continue
        spots.push({
          ...(ride && SPOTS_WITHOUT_GETTING_OFF),
          id: `bottles-${index}`,
          x,
          z,
          y: 0.8,
          label: 'Collect',
          run: () =>
            void reach(async () => {
              const { picked, dropped } = await collect({ spot: index })
              if (dropped) return 'You yawned and dropped one. Smash.'
              const has = bottles + picked
              if (has >= room)
                return ride
                  ? `The ${KINDS[ride].name.toLowerCase()} is full. Off to the machine.`
                  : hasCar
                    ? 'The huge bag is full. Get Grandma’s car, a bike or a scooter.'
                    : 'The huge bag is full. Rent a bike or a scooter to take more.'
              const some = `${picked} ${picked === 1 ? 'bottle' : 'bottles'}`
              const size = bagFor(has)
              return bottles > 0 && size > bagFor(bottles)
                ? `${some}. You need the ${BAGS[size].name.toLowerCase()} now.`
                : some
            }),
        })
      }
    if (toReturn > 0 && inReach(BOTTLE_MACHINE, AT_MACHINE.saddle))
      spots.push({
        ...BOTTLE_MACHINE,
        ...(ride && SPOTS_WITHOUT_GETTING_OFF),
        id: 'machine',
        y: 2.3,
        reach: AT_MACHINE.foot,
        label: `Return, ${formatCents(isCarHere ? total : worth(mine?.bag))}`,
        run: () =>
          void run(async () => {
            const { cents, left } = await cashIn()
            clink(toReturn - left)
            if (!ride) game.pose('cheer')
            setSaid(
              left > 0
                ? `${formatCents(cents)}. The machine is full now.`
                : formatCents(cents),
            )
          }),
      })
    for (const { number, kind, x, z } of ride ? [] : finds)
      spots.push({
        id: `find-${number}`,
        x,
        z,
        y: 0.9,
        label: FINDS[kind].name,
        run: () =>
          void reach(async () => {
            await pickUp({ number })
            return `For ${partner?.name}`
          }),
      })
  }

  const pins: Array<MapPin> = finds
    .slice(0, MAX_PINS)
    .map(({ number, x, z }) => ({
      id: `find-${number}`,
      name: `Gift for ${partner?.name}`,
      detail:
        Math.hypot(x - FRONT_DOOR.x, z - FRONT_DOOR.z) > GIFT_IS_FAR_FROM_M
          ? 'Across town'
          : 'Near home',
      Icon: BoxIcon,
      strong: true,
      // Some are at the other end of town.
      stays: true,
      // Beside it, where you do not hide it yourself.
      x: x - 0.8,
      z: z - 1.1,
      y: 6,
    }))
  if (bottles + inCar > 0)
    pins.push({
      id: 'machine',
      name: 'Bottle machine',
      detail: `${formatCents(total)} to collect`,
      Icon: BottleIcon,
      x: BOTTLE_MACHINE.x,
      z: BOTTLE_MACHINE.z - 1.8,
      stays: true,
      y: 4,
      strong: true,
    })
  const piles = [
    { of: outfit, pile },
    { of: outfit ? 0 : 1, pile: theirs?.pile ?? [] },
  ] as const
  const bedside = {
    piles,
    gnomes: state.gnomes,
    bag: place === 'flat' && bottles > 0 ? bagFor(bottles) : null,
  }
  const tired = free && isTired(energy)

  return {
    spots,
    blocks: {
      town: [{ x: BOTTLE_MACHINE.x, z: BOTTLE_MACHINE.z, w: 1.2, d: 0.75 }],
      flat: blocksOf(bedside),
    },
    pins,
    scenes: {
      town: <Town clusters={clusters} finds={finds} />,
      flat: <Bedside {...bedside} />,
    },
    icon: tired
      ? {
          label: 'Go to bed',
          detail: 'You are tired.',
          Icon: YawnIcon,
          run: () => {
            setView('tired')
            game.open()
          },
        }
      : hasCar && inCar >= TRUNK_HOLDS
        ? {
            label: 'Return the bottles',
            detail: 'Drive Grandma’s car to the machine.',
            Icon: CarIcon,
            run: game.openMap,
          }
        : isFull && !ride
          ? {
              label: hasCar ? 'Get Grandma’s car' : 'Rent a bike or a scooter',
              detail: hasCar
                ? 'Or a bike or a scooter, for more bottles.'
                : 'For more bottles than a bag can hold.',
              Icon: hasCar ? CarIcon : BikeIcon,
              run: game.openMap,
            }
          : null,
    inHand:
      bottles > 0 && place === 'town' && handsFree(carrying)
        ? {
            name: `${bottles}${bottles > room ? '' : ` of ${ride ? room : BAGS[bagFor(bottles)].holds}`} bottles, ${formatCents(worth(mine?.bag))}`,
            hint:
              !isFull || ride
                ? 'Return them at the supermarket.'
                : hasCar
                  ? 'Full. Grandma’s car, a bike or a scooter takes more.'
                  : 'Full. A bike or a scooter takes more.',
            Icon: BottleIcon,
            inBag: true,
            run: game.openMap,
          }
        : null,
    notice: said,
    sheet: !game.isOpen ? null : asleep ? (
      <Asleep
        energy={energy}
        pile={pile}
        lines={meanwhile ?? []}
        isWalking={isWalking(mine?.night, now)}
        onWake={() => void run(() => wake())}
      />
    ) : view === 'tired' ? (
      <Tired
        energy={energy}
        onSleep={place === 'flat' ? () => void run(() => goToBed()) : undefined}
        onClose={game.close}
      />
    ) : (
      <Morning
        energy={energy}
        pile={pile}
        lines={meanwhile ?? []}
        onOpen={async () => {
          if (await run(() => openPile())) game.close()
        }}
        onClose={game.close}
      />
    ),
  }
}
