import { useMutation } from 'convex/react'
import { lazy, useEffect, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import { SHOPS, msUntilHungry, isWarm } from '../../../../convex/lib/doner'
import type { ShopId } from '../../../../convex/lib/doner'
import { closedNow, opensAgain } from '../../../../convex/lib/hours'
import { useNow } from '../../use-now'
import { SHARED_PLACES } from '../../world/levels'
import type { Spot } from '../../world/spot'
import { FoodIcon } from '../../ui/icons'
import { handsFree } from '../feature'
import type { Additions, FeatureGame } from '../feature'
import { isDoner, itemOf } from './items'
import type { Bites } from './items'
import { ARRIVALS, BLOCKS, COUNTERS, TABLE_SPOTS } from './places'
import { munch } from './sounds'
import { useHome } from '../../use-home'
import { onDemand } from '../../ui/on-demand'

const Counter = onDemand(async () => (await import('./sheet')).Counter)

const Town = lazy(() => import('./scene'))

const NOTICE_MS = 6_000
const BITE_MS = 1_100
const MINUTE = 60_000
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms))

export function useDoner(game: FeatureGame | null): Additions | null {
  const now = useNow()
  const state = useHome(
    'doner',
    game ? { householdId: game.house._id } : 'skip',
  )
  const order = useMutation(api.doner.order)
  const eat = useMutation(api.doner.eat)
  const give = useMutation(api.doner.give)
  const [shop, setShop] = useState<ShopId>('torque')
  const [told, setTold] = useState<string | null>(null)
  const [eating, setEating] = useState(false)
  useEffect(() => {
    if (!told) return
    const timer = setTimeout(() => setTold(null), NOTICE_MS)
    return () => clearTimeout(timer)
  }, [told])
  const latest = useRef(game)
  latest.current = game

  const { place } = game ?? {}
  const eater = game ? state?.players?.[game.me._id] : undefined
  const doner = eater?.doner
  const madeAt = doner?.madeAt
  const bread = doner?.order.bread
  const isLoaded = state !== undefined
  // It comes out of the bag again wherever you go, if your hands are free.
  useEffect(() => {
    const game = latest.current
    if (!game || !isLoaded || place === 'jail') return
    const { carrying } = game
    if (bread) {
      if (handsFree(carrying)) game.carry(itemOf(bread))
    } else if (isDoner(carrying)) game.carry(null)
  }, [place, madeAt, bread, isLoaded])

  if (!game || !state) return null
  const { run, seat, partner, carrying } = game
  const theirs = partner && state.players?.[partner.id]
  const free = game.doing.state === 'free' && !eating
  const full = msUntilHungry(eater?.ate, now)
  const closed = closedNow('doner', now)

  /** Bite by bite, for both to see, and then the server knows. */
  const eatIt = async () => {
    if (!bread || eating) return
    setEating(true)
    for (const bites of [0, 1, 2] as ReadonlyArray<Bites>) {
      latest.current?.carry(itemOf(bread, bites))
      munch()
      await pause(BITE_MS)
    }
    if (!(await run(() => eat()))) latest.current?.carry(itemOf(bread))
    setEating(false)
  }
  const eatSpot = {
    label:
      full > 0
        ? 'Still full'
        : doner && !isWarm(doner, now)
          ? 'Eat it cold'
          : 'Eat',
    run: () => {
      if (full > 0)
        setTold(
          `You are full for another ${Math.ceil(full / MINUTE)} min. The döner waits.`,
        )
      else void eatIt()
    },
  }

  const spots: Array<Spot> = []
  if (free && place === 'town') {
    if (doner)
      for (const { id, x, z } of TABLE_SPOTS)
        spots.push({ ...eatSpot, id: `doner-${id}`, x, z, y: 1.55, reach: 2 })
    else
      for (const { id, x, z } of COUNTERS)
        spots.push({
          id: `doner-${id}`,
          x,
          z,
          y: 1.62,
          reach: 1.9,
          label: closed ?? 'Order a döner',
          off: closed !== null,
          run: () => {
            if (closed) return
            setShop(id)
            game.open()
          },
        })
  }
  if (free && place === 'flat' && doner)
    spots.push({
      ...SHARED_PLACES.sofa,
      ...(seat?.group === 'sofa' && { x: seat.x, z: seat.z }),
      ...eatSpot,
      id: 'doner-sofa',
      first: true,
    })
  const there = partner?.spot
  if (
    free &&
    isDoner(carrying) &&
    !theirs?.doner &&
    there &&
    there.place === place &&
    partner.online &&
    partner.doing.state === 'free'
  )
    spots.push({
      id: 'doner-give',
      group: 'partner',
      name: partner.name,
      x: there.x,
      z: there.z,
      y: 2.05,
      reach: 1.5,
      label: 'Give the döner',
      run: () =>
        void run(async () => {
          await give()
          latest.current?.carry(null)
          setTold(`${partner.name} has your döner now. That is love.`)
        }),
    })

  const { said } = state
  return {
    spots,
    blocks: { town: BLOCKS },
    scenes: { town: <Town last={state.last} isOpen={!closed} /> },
    pins: ARRIVALS.map(({ id, name, x, z }) => ({
      id: `doner-${id}`,
      name,
      detail: 'Döner',
      opens: opensAgain('doner', now),
      Icon: FoodIcon,
      x,
      z,
      y: 4,
    })),
    notice: said && now - said.at < NOTICE_MS ? said.text : told,
    sheet: game.isOpen ? (
      <Counter
        shop={shop}
        stamps={state.stamps ?? 0}
        onClose={game.close}
        onOrder={(wish) => {
          game.close()
          void run(async () => {
            await order({ shop, order: wish })
            setTold(
              `${SHOPS[shop].host}: “Here you go. Eat it while it is warm.”`,
            )
          })
        }}
      />
    ) : null,
  }
}
