import { useMutation, useQuery } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { lazy, useEffect, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import {
  BOTTLE_SPOTS,
  FINDS,
  MACHINE,
  MAX_BAG,
  bottlesAt,
  count,
  energyLevel,
  findsFor,
  isTired,
  worth,
} from '../../../../convex/lib/sleep'
import { isWalking } from '../../../../convex/lib/sleepwalk'
import { BottleIcon, BoxIcon } from '../../ui/icons'
import { useNow } from '../../use-now'
import { FIXED } from '../../world/levels'
import type { Spot } from '../../world/spot'
import { BOTTLES as BAG, handsFree } from '../feature'
import type { Additions, FeatureGame, MapPin } from '../feature'
import { clink } from './clink'
import { formatCents } from './money'
import { HOME } from '../../outdoors/places'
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
const FAR = 150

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
  useEffect(() => {
    const game = latest.current
    if (!game) return
    if (place === 'town' && bottles > 0 && !game.carrying) game.carry(BAG)
    if ((place === 'flat' || bottles === 0) && game.carrying === BAG)
      game.carry(null)
  }, [place, bottles])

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

  /** Bends down, and tells what came of it. */
  const reach = async (move: () => Promise<string>) => {
    game.pose('bend')
    setTimeout(() => latest.current?.pose(null), BEND_MS)
    await run(async () => setSaid(await move()))
  }
  const spots: Array<Spot> = []
  if (place === 'flat' && free) {
    spots.push({
      ...FIXED.bed,
      ...(lying && game.seat && { x: game.seat.x, z: game.seat.z }),
      id: 'sleep',
      label: 'Sleep',
      run: () => void run(() => goToBed()),
    })
    if (partnerAsleep && partner?.online)
      spots.push({
        ...FIXED.bed,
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
      for (const { index, x, z } of clusters)
        spots.push({
          id: `bottles-${index}`,
          x,
          z,
          y: 0.8,
          label: 'Collect',
          run: () =>
            void reach(async () => {
              const { picked, dropped } = await collect({ spot: index })
              if (dropped) return 'You yawned and dropped one. Smash.'
              if (bottles + picked >= MAX_BAG) return 'Your bag is full.'
              return `${picked} ${picked === 1 ? 'bottle' : 'bottles'}`
            }),
        })
    if (bottles > 0)
      spots.push({
        ...MACHINE,
        id: 'machine',
        y: 2.3,
        reach: 3,
        label: `Return, ${formatCents(worth(mine?.bag))}`,
        run: () =>
          void run(async () => {
            const { cents, left } = await cashIn()
            clink(bottles - left)
            game.pose('cheer')
            setSaid(
              left > 0
                ? `${formatCents(cents)}. The machine is full now.`
                : formatCents(cents),
            )
          }),
      })
    for (const { number, kind, x, z } of finds)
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
        Math.hypot(x - HOME.x, z - HOME.z) > FAR ? 'Across town' : 'Near home',
      Icon: BoxIcon,
      strong: true,
      // Some are at the other end of town.
      stays: true,
      // Beside it, where you do not hide it yourself.
      x: x - 0.8,
      z: z - 1.1,
      y: 6,
    }))
  if (bottles > 0)
    pins.push({
      id: 'machine',
      name: 'Bottle machine',
      detail: `${formatCents(worth(mine?.bag))} to collect`,
      Icon: BottleIcon,
      x: MACHINE.x,
      z: MACHINE.z - 1.8,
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
    bag: place === 'flat' && bottles > 0,
  }
  const tired = free && isTired(energy)

  return {
    spots,
    blocks: {
      town: [{ x: MACHINE.x, z: MACHINE.z, w: 1.2, d: 0.75 }],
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
      : null,
    inHand:
      bottles > 0 && place === 'town' && (!carrying || carrying === BAG)
        ? {
            name: `${bottles} ${bottles === 1 ? 'bottle' : 'bottles'}, ${formatCents(worth(mine?.bag))}`,
            hint: 'Return them at the supermarket.',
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
