import { useMutation } from 'convex/react'
import { lazy, useEffect, useRef, useState } from 'react'
import { api } from '~/lib/api'
import {
  EMPTY_OF,
  PUB,
  drunkOf,
  feels,
  hadEnough,
  isBottled,
  levelOf,
  soberIn,
} from '../../../../convex/lib/drinks'
import type { BottledId, DrinkId } from '../../../../convex/lib/drinks'
import { closedNow, opensAgain } from '../../../../convex/lib/hours'
import { serverNow, timeAtHome } from '../../clock'
import { BeerIcon } from '../../ui/icons'
import { useHome } from '../../use-home'
import { useNow } from '../../use-now'
import { USUAL_REACH_M } from '../../world/spot'
import type { Spot } from '../../world/spot'
import { mover, walker } from '../../world/walker'
import { handsFree } from '../feature'
import type { Additions, FeatureGame } from '../feature'
import { GROUP } from '../friday/places'
import { isFridayBeer } from '../friday/time'
import { thingIn } from '../kitchen/items'
import { isServed, servedAs } from './items'
import { ARRIVAL, BLOCKS, COUNTER } from './places'
import { gulp, hiccup } from './sounds'
import { setDrinker } from './tipsy'
import { onDemand } from '../../ui/on-demand'

const Bar = onDemand(async () => (await import('./sheet')).Bar)

const Town = lazy(() => import('./scene'))

const NOTICE_MS = 6_000
const IN_YOUR_BAG = 'The empty bottle is in your bag for the machine.'
const SIPS = 3
const SIP_MS = 1_100
const MINUTE = 60_000
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms))

export function useDrinks(game: FeatureGame | null): Additions | null {
  const now = useNow()
  const state = useHome(
    'drinks',
    game ? { householdId: game.house._id } : 'skip',
  )
  const order = useMutation(api.drinks.order)
  const drink = useMutation(api.drinks.drink)
  const [told, setTold] = useState<string | null>(null)
  const drinking = useRef(false)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!told) return
    const timer = setTimeout(() => setTold(null), NOTICE_MS)
    return () => clearTimeout(timer)
  }, [told])
  const latest = useRef(game)
  latest.current = game

  const mine = game ? state?.players?.[game.me._id] : undefined
  const partnerId = game?.partner?.id
  const theirs = partnerId && state?.players?.[partnerId]
  useEffect(() => setDrinker('own', mine), [mine])
  useEffect(() => setDrinker('partner', theirs || undefined), [theirs])

  const { place, carrying = null } = game ?? {}
  const glassIsLost = isServed(carrying) && (place !== 'town' || !busy)
  useEffect(() => {
    if (glassIsLost) latest.current?.carry(null)
  }, [glassIsLost])

  if (!game || !state) return null
  const { run, seat } = game
  const free = game.doing.state === 'free' && !busy
  const closed = closedNow('pub', timeAtHome(now))

  const sip = async () => {
    const id = latest.current?.seat ? 'sit-drink' : 'drink'
    latest.current?.pose(id)
    for (let sip = 0; sip < SIPS; sip++) {
      gulp()
      await pause(SIP_MS)
    }
    const isAtIt = mover.doing?.id === id
    if (isAtIt) latest.current?.pose(null)
    return isAtIt
  }
  const once = async (work: () => Promise<void>) => {
    if (drinking.current) return
    drinking.current = true
    setBusy(true)
    await work()
    drinking.current = false
    setBusy(false)
  }
  const tellOf = (id: DrinkId, before: number, more = '') => {
    if (before >= 1) hiccup()
    const said = `${feels(before + (id === 'beer' ? 1 : 2))}${more}`
    const isAtTable = latest.current?.seat?.group === GROUP
    setTold(
      isAtTable && isFridayBeer(timeAtHome(serverNow()))
        ? `Prost! ${said}`
        : said,
    )
  }

  const orderOne = (id: DrinkId) =>
    once(async () => {
      const before = levelOf(mine, serverNow())
      if (!(await run(() => order({ drink: id })))) return
      latest.current?.carry(servedAs(id))
      await sip()
      if (latest.current?.place === 'town') latest.current.carry(null)
      tellOf(id, before)
    })

  const bottle = thingIn(carrying)
  const drinkUp = (id: BottledId) =>
    once(async () => {
      if (hadEnough(mine, serverNow()))
        return setTold('You have had enough. Wait a few minutes.')
      const before = levelOf(mine, serverNow())
      if (!(await sip()) || thingIn(latest.current?.carrying) !== id) return
      if (!(await run(() => drink({ drink: id })))) return
      latest.current?.carry(null)
      tellOf(id, before, EMPTY_OF[id] ? ` ${IN_YOUR_BAG}` : '')
    })

  const openBar = () => {
    if (handsFree(carrying)) game.open()
    else setTold('Your hands are full. Put that down first.')
  }
  const spots: Array<Spot> = []
  if (free && place === 'town')
    spots.push({
      id: 'pub',
      group: 'pub',
      name: PUB.name,
      ...COUNTER,
      y: 1.7,
      reach: 1.9,
      label: closed ?? 'Order a drink',
      off: closed !== null,
      run: () => {
        if (!closed) openBar()
      },
    })
  if (free && seat?.group === GROUP && !closed)
    spots.push({
      id: 'pub-table',
      group: GROUP,
      name: PUB.name,
      x: seat.x,
      z: seat.z,
      y: 1.25,
      first: true,
      label: 'Order a drink',
      run: openBar,
    })
  if (free && place === 'flat' && isBottled(bottle)) {
    const label = `Drink the ${bottle}`
    const run = () => void drinkUp(bottle)
    spots.push(
      seat
        ? {
            id: 'drink',
            group: seat.group,
            x: seat.x,
            z: seat.z,
            y: 1.75,
            first: true,
            label,
            run,
          }
        : {
            id: 'drink',
            get x() {
              return walker.x
            },
            get z() {
              return walker.z
            },
            y: 2.1,
            away: () => USUAL_REACH_M - 0.01,
            group: 'drink',
            rank: -1,
            first: true,
            label,
            run,
          },
    )
  }

  const isOnFriday = isFridayBeer(timeAtHome(now))
  const drunk = drunkOf(mine, now)
  const minutes = Math.ceil(soberIn(mine, now) / MINUTE)
  return {
    spots,
    blocks: { town: BLOCKS },
    scenes: { town: <Town isOpen={!closed} /> },
    pins: [
      {
        id: 'pub',
        name: PUB.name,
        detail: isOnFriday ? 'Friday beer' : 'Drinks',
        strong: isOnFriday,
        stays: isOnFriday,
        opens: opensAgain('pub', timeAtHome(now)),
        Icon: BeerIcon,
        x: ARRIVAL.x,
        z: ARRIVAL.z,
        y: 4,
      },
    ],
    icon:
      drunk > 0
        ? {
            label: drunk > 0.5 ? 'You are drunk' : 'You are tipsy',
            detail: `Sober in about ${minutes} min.`,
            Icon: BeerIcon,
          }
        : null,
    notice: told,
    sheet: game.isOpen ? (
      <Bar
        enough={hadEnough(mine, now)}
        onClose={game.close}
        onOrder={(id) => {
          game.close()
          void orderOne(id)
        }}
      />
    ) : null,
  }
}
