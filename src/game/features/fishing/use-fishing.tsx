import { useMutation } from 'convex/react'
import { lazy, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { api } from '~/lib/api'
import { isHere } from '../../../../convex/lib/arrivals'
import { MAX_BOXES } from '../../../../convex/lib/catalog'
import { PUB } from '../../../../convex/lib/drinks'
import {
  HOST_SAYS,
  TASKS,
  TASK_IDS,
  WARDEN,
  WATERS,
  riverCleanness,
  filletsOf,
  findWater,
  isAllowed,
  isCatch,
  onlyLastTaskLeft,
  kindOf,
  priceOf,
  trashIn,
  wardenAt,
} from '../../../../convex/lib/fishing'
import type {
  Fishing,
  TaskId,
  Water,
  WaterId,
} from '../../../../convex/lib/fishing'
import { isOpenAt } from '../../../../convex/lib/hours'
import { isFull } from '../../spots'
import { serverNow } from '../../clock'
import { FishIcon } from '../../ui/icons'
import { useHome } from '../../use-home'
import { useAction } from '../../use-action'
import { useNow } from '../../use-now'
import { SHARED_PLACES, FLAT, beside } from '../../world/levels'
import type { Spot } from '../../world/spot'
import { board, mover, standAt, useRide, walker } from '../../world/walker'
import { serve as kneel } from '../care/helping'
import { COUNTER as PUB_COUNTER } from '../drinks/places'
import { handsFree } from '../feature'
import type { Additions, FeatureGame } from '../feature'
import { inPark } from '../heidepark/layout'
import { SINK_AT } from '../kitchen/places'
import { scrub } from '../kitchen/sound'
import { hold as holdMove } from '../moves/movement'
import { itemFor } from './items'
import { again } from './line'
import { begin, change, equip, newsNow, own, pass, watch } from './own'
import { Panel } from './panel'
import { BLOCKS, arrivalAt, middleOf } from './places'
import { isFishing, moveFor } from './rod'
import type { Angler } from './scene'
import { click, snap, whoosh } from './sounds'
import { formatLong, outsideLine, verdictOn } from './words'
import { onDemand } from '../../ui/on-demand'
import { formatMoney } from '~/lib/format'

const Book = onDemand(async () => (await import('./book')).Book)
const Licence = onDemand(async () => (await import('./licence')).Licence)

const Scene = lazy(() => import('./scene'))

const TOLD_MS = 6_000
const FILLET_MS = 1_800
const REEL_CLICK_EVERY_S = 0.09
const PLACE_TAKEN_WITHIN_M = 1.1
const PARK_SHOWN_WITHIN_M = 60
const VIEW = { height: 1.65, further: 0.98, swing: 2.4 }
const ASIDE = 0.3
const VIEW_OF_CATCH = { height: 0.42, further: 0.56, aside: Math.PI - 0.45 }

const WARDEN_GONE_AFTER_S = WARDEN.stays + 6

function taskLine(id: TaskId, fishing: Fishing) {
  const { name, says, needs, has } = TASKS[id]
  const count = Math.min(needs, has(fishing))
  return `${name}: ${says}${needs > 1 ? ` ${count} of ${needs}.` : ''}`
}

function viewFrom({ stands: [one, other], turn }: Water, index: number) {
  const left =
    (other.x - one.x) * Math.cos(turn) - (other.z - one.z) * Math.sin(turn)
  return { ...VIEW, aside: Math.sign(left) * (index ? -ASIDE : ASIDE) }
}

export function useFishing(game: FeatureGame | null): Additions | null {
  const now = useNow()
  const kept = useHome(
    'fishing',
    game ? { householdId: game.house._id } : 'skip',
  )
  const land = useMutation(api.fishing.land)
  const serve = useMutation(api.fishing.serve)
  const fillet = useMutation(api.fishing.fillet)
  const sell = useMutation(api.fishing.sell)
  const inSheet = useAction()
  const takeTest = useMutation(api.fishing.takeTest)
  const report = useMutation(api.fishing.report)
  const check = useMutation(api.fishing.check)
  const buy = useMutation(api.fishing.buy)
  const [told, setTold] = useState<string | null>(null)
  useEffect(() => {
    if (!told) return
    const timer = setTimeout(() => setTold(null), TOLD_MS)
    return () => clearTimeout(timer)
  }, [told])

  const isOut = isFishing(useRide()?.move)
  const filleting = useRef(false)
  const reminded = useRef(new Set<string>())
  const checked = useRef(-1)
  const latest = useRef(game)
  latest.current = game

  const news = useSyncExternalStore(watch, newsNow)
  const { phase, miss, caught } = own.line
  const { is } = phase
  const held = isOut && is === 'landed' && caught ? itemFor(caught) : null
  useEffect(() => {
    if (!held) return
    latest.current?.carry(held)
    return () => latest.current?.carry(null)
  }, [held])
  useEffect(() => {
    if (isOut) void import('./body')
  }, [isOut])
  useEffect(() => {
    if (!isOut) return
    if (is === 'fly') whoosh()
    if (miss === 'snap') snap()
  }, [isOut, news, is, miss])

  const isFree = game?.doing.state === 'free'
  useEffect(() => {
    if (isOut && !isFree) standAt(walker)
  }, [isOut, isFree])

  const clean = riverCleanness(kept?.book)
  const ready = kept ? onlyLastTaskLeft(kept) : false
  useEffect(() => {
    if (kept) equip(kept.tackle, { clean, ready })
  }, [kept, clean, ready, isOut])

  const flat = game?.house._id
  const yours = isOut && own.water ? (own.water.id as WaterId) : null
  const warden = flat && yours ? wardenAt(flat, findWater(yours), now) : null
  const mayFish =
    !kept || !game || !yours || isAllowed(yours, kept, game.me._id)
  const checks = warden?.checks ? warden.round : null
  useEffect(() => {
    if (checks === null || checked.current === checks || !yours) return
    checked.current = checks
    if (mayFish)
      return setTold('The warden looks at your licence, nods and walks on.')
    check({ water: yours }).then(
      (verdict) => verdict && standAt(walker),
      console.error,
    )
  }, [checks, yours, mayFish, check])

  if (!game || !kept) return null
  const { me, house, partner, neighbours, place, petAt, carrying, run } = game
  const { petName } = house
  const { book, bucket, tackle, licences, tasks } = kept
  const hasLicence = licences.includes(me._id)
  const hasPolice = isHere(house.arrived, 'police')

  const start = (water: Water, index: number) => () => {
    if (petAt?.at === 'out' && petAt.userId === me._id)
      return setTold(`Bring ${petName} home first. The fish can smell it.`)
    if (!handsFree(carrying)) return setTold('You need both hands for the rod.')
    const id = water.id as WaterId
    if (!isAllowed(id, kept, me._id)) {
      const near = wardenAt(house._id, water, serverNow())
      if (
        near &&
        near.until < WARDEN.warns &&
        near.until > -WARDEN_GONE_AFTER_S
      )
        return setTold('Not now. The warden is looking. Admire the ducks.')
      const why = water.closed ? 'pond' : 'licence'
      if (!reminded.current.has(why)) {
        reminded.current.add(why)
        setTold(
          water.closed
            ? 'The sign says that nobody may fish here. Pack up when the warden comes.'
            : 'You have no licence. Pack up when the warden comes, or take the test in the Fish app.',
        )
      }
    }
    standAt({ ...water.stands[index], turn: water.turn })
    begin(water, me._id)
    let clicks = 0
    const fishes = viewFrom(water, index)
    const follow = { ...fishes }
    board({
      move: 'fish-rod',
      follow,
      go: (_, _blocked, seconds) => {
        pass(seconds)
        const { line } = own
        const move = moveFor(line.phase)
        if (mover.doing?.id !== move) holdMove(mover, move)
        Object.assign(
          follow,
          line.phase.is === 'landed' ? VIEW_OF_CATCH : fishes,
        )
        if (line.phase.is !== 'fight' || !line.held) return
        clicks += seconds * (0.6 + line.phase.spin)
        if (clicks < REEL_CLICK_EVERY_S) return
        clicks = 0
        click()
      },
    })
  }

  const finish = (keep: boolean) => {
    const { cast } = own.line
    change(again)
    if (cast) {
      const { by: _by, ...rest } = cast
      void run(() => land({ ...rest, keep }))
    }
  }
  const isComing =
    warden !== null &&
    !mayFish &&
    warden.until < WARDEN.warns &&
    (warden.until > 0 || (warden.checks && checked.current !== warden.round))
  const stop = () => {
    if (own.line.phase.is === 'landed') finish(false)
    standAt(walker)
    if (isComing) setTold('He looks at you. You look at a duck. He walks on.')
  }
  const next = TASK_IDS.find((id) => !tasks.includes(id))

  const others = [partner, ...neighbours].flatMap((one) =>
    one?.spot?.place === 'town' && isFishing(one.spot.gesture?.id)
      ? [{ id: one.id, spot: one.spot }]
      : [],
  )
  const spots: Array<Spot> = []
  if (isFree && place === 'town') {
    if (!isOut)
      for (const water of WATERS)
        water.stands.forEach((at, index) => {
          const isTaken = others.some(
            ({ spot }) =>
              Math.hypot(spot.x - at.x, spot.z - at.z) < PLACE_TAKEN_WITHIN_M,
          )
          if (isTaken) return
          spots.push({
            id: `fish-${water.id}-${index}`,
            ...at,
            y: 1.2,
            reach: 1.7,
            label: 'Fish',
            run: start(water, index),
          })
        })
  }
  if (
    isFree &&
    place === 'flat' &&
    petAt?.at === 'flat' &&
    handsFree(carrying)
  ) {
    const full = isFull(house, now)
    bucket.forEach(({ kind, cm }, index) => {
      if (!isCatch(kind)) return
      const { name } = kindOf(kind)
      spots.push({
        id: `fish-serve-${index}`,
        ...FLAT.bowl,
        y: 0.9,
        reach: 1.5,
        group: 'fish-bucket',
        name: 'Bucket',
        label: full
          ? `${petName} is full`
          : `Serve the ${name.toLowerCase()}, ${formatLong(cm)}`,
        off: full,
        run: async () => {
          let verdict = null
          const isDone = await run(async () => {
            verdict = await serve({ kind, cm })
          })
          if (!isDone || !verdict) return
          kneel()
          setTold(`${name}: ${verdictOn(petName, verdict)}`)
        },
      })
    })
  }

  if (isFree && place === 'flat' && !carrying && !game.seat)
    bucket.forEach(({ kind, cm }, index) => {
      if (!isCatch(kind)) return
      const { name } = kindOf(kind)
      spots.push({
        ...SHARED_PLACES.window,
        id: `fish-fillet-${index}`,
        group: 'fish-sink',
        name: 'Bucket',
        label: `Fillet the ${name.toLowerCase()}, ${formatLong(cm)}`,
        run: async () => {
          if (filleting.current) return
          filleting.current = true
          standAt(SINK_AT)
          game.pose('scrub')
          scrub()
          await new Promise((done) => setTimeout(done, FILLET_MS))
          latest.current?.pose(null)
          await run(async () => {
            const count = await fillet({ kind, cm })
            const { food } = filletsOf({ kind, cm })
            setTold(
              `${count} ${food === 'salmon' ? 'salmon' : 'fish'} ${count > 1 ? 'fillets' : 'fillet'}, in the fridge. The cookbook at the stove knows what to do.`,
            )
          })
          filleting.current = false
        },
      })
    })

  if (isFree && place === 'town' && !game.seat && isOpenAt('pub', now)) {
    const fish = bucket.flatMap(({ kind, cm }) =>
      isCatch(kind) ? [{ kind, cm }] : [],
    )
    const offer = (id: string, what: string, sold: typeof fish) => {
      const price = sold.reduce((sum, one) => sum + priceOf(one), 0)
      spots.push({
        ...PUB_COUNTER,
        id: `fish-sell-${id}`,
        group: 'pub',
        name: PUB.name,
        y: 1.7,
        reach: 1.9,
        label: `Sell ${what} for ${formatMoney(price)}`,
        run: () =>
          void run(async () => {
            const paid = await sell({ fish: sold })
            const says = HOST_SAYS[Math.floor(Math.random() * HOST_SAYS.length)]
            setTold(`${PUB.host}: “${says}” That is ${formatMoney(paid)}.`)
          }),
      })
    }
    if (fish.length > 1) offer('all', `all ${fish.length} fish`, fish)
    fish.forEach((one, index) =>
      offer(
        `${index}`,
        `the ${kindOf(one.kind).name.toLowerCase()}, ${formatLong(one.cm)},`,
        [one],
      ),
    )
  }

  const anglers: Array<Angler> = [
    ...(isOut
      ? [{ who: 'you', now: () => ({ ...walker, move: mover.doing?.id }) }]
      : []),
    ...others.map(({ id, spot }) => ({
      who: id === partner?.id ? 'partner' : id,
      now: () => ({ ...spot, move: spot.gesture?.id }),
    })),
  ]

  const at = others.find(({ id }) => id === partner?.id)?.spot
  const theirs =
    at &&
    WATERS.find(({ stands }) =>
      stands.some(
        (one) =>
          Math.hypot(at.x - one.x, at.z - one.z) < PLACE_TAKEN_WITHIN_M * 2,
      ),
    )
  const isKnown = Object.keys(book).length > 0
  const isAtPark = place === 'town' && inPark(walker, PARK_SHOWN_WITHIN_M)
  return {
    spots,
    alone: isOut,
    blocks: { town: BLOCKS },
    scenes: {
      town: <Scene flat={house._id} anglers={anglers} tackle={tackle} />,
    },
    pins: WATERS.filter((water: Water, index) =>
      water.lake ? isAtPark : index === 0 || isKnown,
    ).map((water) => ({
      id: `fishing-${water.id}`,
      name: water.name,
      detail: findWater(water.id).closed ? 'Fishing forbidden' : 'Fishing',
      Icon: FishIcon,
      ...middleOf(water),
      y: 4,
      run: () => game.go('town', beside(arrivalAt(water), game.outfit)),
    })),
    panel: isOut ? (
      <Panel
        petName={petName}
        book={book}
        bucket={bucket.length}
        tackle={tackle}
        hasRoomForBox={house.boxes < MAX_BOXES}
        warning={isComing ? 'The warden is coming. Pack up!' : null}
        task={next ? taskLine(next, kept) : null}
        outside={outsideLine(now)}
        onDone={finish}
        onStop={stop}
      />
    ) : undefined,
    inHand:
      bucket.length > 0 && place === 'flat' && !carrying
        ? {
            inBag: true,
            name: bucket.length > 1 ? `${bucket.length} fish` : '1 fish',
            hint: isFull(house, now)
              ? `Fillet it at the sink. ${petName} is full.`
              : 'Serve it at the bowl, or fillet it at the sink.',
            Icon: FishIcon,
          }
        : null,
    apps: [
      {
        id: 'fishing',
        label: 'Fish',
        Icon: FishIcon,
        on: 'phone',
        group: 'together',
        run: game.open,
      },
    ],
    sheet: game.isOpen ? (
      <Book
        petName={petName}
        fishing={kept}
        wallet={house.wallet}
        trash={trashIn(book)}
        licence={
          <Licence
            isYours={hasLicence}
            hasPolice={hasPolice}
            poacher={
              hasPolice &&
              partner &&
              theirs &&
              !isAllowed(theirs.id, kept, partner.id)
                ? partner.name
                : null
            }
            isAtPond={theirs?.id === 'pond'}
            problem={inSheet.problem}
            onTest={async (answers) => {
              let wrong: number | null | undefined
              await inSheet.run(async () => {
                wrong = await takeTest({ answers: [...answers] })
              })
              return wrong
            }}
            onReport={() =>
              void run(async () => {
                await report()
                game.close()
                setTold('They wrote it down. They did not ask who you are.')
              })
            }
          />
        }
        onBuy={(id) => buy({ id })}
        nameOf={(id) =>
          id === me._id
            ? 'you'
            : id === partner?.id
              ? partner.name
              : 'a former flatmate'
        }
        onClose={game.close}
      />
    ) : null,
    notice: told,
  }
}
