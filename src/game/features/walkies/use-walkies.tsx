import { useMutation } from 'convex/react'
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import { findPetLook } from '../../../../convex/lib/petLooks'
import {
  CAFE,
  COFFEE_PRICE,
  HIDEOUTS,
  MAX_BOLTS,
  MEET_BISMARCK_AGAIN_MS,
  HAND_HELD_OUT_MS,
  PILE_STAYS_MS,
} from '../../../../convex/lib/walkies'
import { isAreaKnown } from '../../../../convex/lib/missing'
import { closedNow } from '../../../../convex/lib/hours'
import type { How } from '../../../../convex/lib/walkies'
import { TOWNSPEOPLE } from '../../../../convex/lib/townspeople'
import { useNow } from '../../use-now'
import { SHARED_PLACES, onLanding } from '../../world/levels'
import type { Spot } from '../../world/spot'
import { canStand, mover, useRide, walker } from '../../world/walker'
import { useWash } from '../bath/use-bath'
import { isKind } from '../../../../convex/lib/rental'
import { isSeat } from '../driving/car'
import { didShady } from '../people/shady'
import type { Additions, FeatureGame, MapPin } from '../feature'
import { bodyOf } from '../people/folk'
import { PawIcon } from './icons'
import { isOn, pal, pileAt, sitAt } from './pal'
import { BENCH_SPOTS, waitsAt } from './places'
import { call } from './sounds'
import { standable } from './steer'
import { tell } from './words'
import { useHome } from '../../use-home'

const scene = () => import('./scene')
const Companion = lazy(() =>
  scene().then(({ Companion }) => ({ default: Companion })),
)
const Pull = lazy(() => scene().then(({ Pull }) => ({ default: Pull })))
const Stranger = lazy(() =>
  scene().then(({ Stranger }) => ({ default: Stranger })),
)
const Piles = lazy(() => scene().then(({ Piles }) => ({ default: Piles })))
const Runaway = lazy(() =>
  scene().then(({ Runaway }) => ({ default: Runaway })),
)
const SlipsOut = lazy(() =>
  scene().then(({ SlipsOut }) => ({ default: SlipsOut })),
)
const Waiting = lazy(() =>
  scene().then(({ Waiting }) => ({ default: Waiting })),
)
const Hands = lazy(() => scene().then(({ Hands }) => ({ default: Hands })))
const Hook = lazy(() =>
  import('./things').then(({ Hook }) => ({ default: Hook })),
)

export const CARRIER = 'walkies-carrier'
export const COFFEE = 'walkies-coffee'

const NOTE_SHOWN_MS = 5_000
const BENDS_DOWN_FOR_MS = 1_100
/** Holding out a hand to a cat takes a while. */
const COAXING_TAKES_MS = 2_600
/** You are in your own hall for a moment before you are out of the door. */
const STAYS_IN_HALL_MS = 1_500
/** A cup is empty after this. */
const CUP_EMPTY_AFTER_MS = 100_000
/** Whoever comes in later than this finds an empty flat. */
const LEFT_JUST_NOW_MS = 8_000
const TELL_TOGETHER_EVERY_MS = 31_000
/** How long a hand waits for a partner who has gone through a door. */
const HAND_WAITS_MS = 4_000
const DOG_HEARS_WITHIN_M = 7

/** Does something a little later, unless this is over by then. */
function useAfter(active: boolean, ms: number, what: () => void) {
  const latest = useRef(what)
  latest.current = what
  useEffect(() => {
    if (!active) return
    const timer = setTimeout(() => latest.current(), ms)
    return () => clearTimeout(timer)
  }, [active, ms])
}

export function useWalkies(game: FeatureGame | null): Additions | null {
  const { wash } = useWash(game)
  const state = useHome(
    'walkies',
    game ? { householdId: game.house._id } : 'skip',
  )
  // Your flat may have given them another name.
  const town = useHome(
    'people',
    game ? { householdId: game.house._id } : 'skip',
  )
  const start = useMutation(api.walkies.start)
  const comeHome = useMutation(api.walkies.comeHome)
  const answer = useMutation(api.walkies.answer)
  const letOut = useMutation(api.walkies.letOut)
  const meetBismarck = useMutation(api.walkies.meetBismarck)
  const cleanUp = useMutation(api.walkies.cleanUp)
  const startle = useMutation(api.walkies.startle)
  const find = useMutation(api.walkies.find)
  const takeHand = useMutation(api.walkies.takeHand)
  const letGo = useMutation(api.walkies.letGo)
  const together = useMutation(api.walkies.together)
  const buyCoffee = useMutation(api.walkies.buyCoffee)
  const now = useNow()
  const isRiding = useRide() !== null
  const [note, setNote] = useState<string | null>(null)
  useEffect(() => {
    if (!note) return
    const timer = setTimeout(() => setNote(null), NOTE_SHOWN_MS)
    return () => clearTimeout(timer)
  }, [note])
  const latest = useRef(game)
  latest.current = game

  const { place, carrying = null, partner = null, seat = null } = game ?? {}
  const myId = game?.me._id
  const pet = game?.house.petName ?? ''
  const species = game?.house.species
  const walk = state?.walk ?? null
  const lost = state?.lost ?? null
  const mine = walk !== null && walk.by === myId
  const free = game?.doing.state === 'free'
  const beside =
    partner?.spot && partner.spot.place === place ? partner.spot : null
  const isWithUs = walk !== null && (mine || beside !== null)

  // Both screens tell the same story, whoever holds the lead.
  const happening = walk && isOn(walk.now) ? walk.now : undefined
  const chapter = happening && isWithUs ? happening : null
  useEffect(() => {
    if (chapter) setNote(tell(chapter, pet, species))
    if (chapter?.ends === 'left' && mine) didShady('pile')
    // Asking a cat again is no news.
  }, [chapter?.id, chapter?.ends, pet, species])

  const nameOfPerson = (id: string) =>
    town?.changed[id]?.name ??
    TOWNSPEOPLE.find((one) => one.id === id)?.name ??
    'Somebody'
  const trail = lost?.trail
  const lostAt = lost?.at
  const isLoaded = state !== undefined
  const seenLost = useRef<number | null | undefined>(undefined)
  useEffect(() => {
    if (!isLoaded) return
    const before = seenLost.current
    seenLost.current = lostAt ?? null
    if (before === undefined || !lostAt || !lost) return
    setNote(
      lost.bolts > 0
        ? `Too fast. ${pet} has run on.`
        : lost.trail
          ? `${pet} has slipped out. Ask people in town if they saw it.`
          : `${pet} ran off. The map says where to listen.`,
    )
  }, [isLoaded, lostAt, pet])

  // Whichever of you asked, both know it then.
  const clues = trail?.told.length ?? 0
  const seenClues = useRef<number | null>(null)
  useEffect(() => {
    if (!isLoaded) return
    const before = seenClues.current
    seenClues.current = clues
    const witness = trail?.told.at(-1)
    if (before === null || clues <= before || !witness) return
    setNote(
      `${nameOfPerson(witness)} saw ${pet}. ${
        clues === 1
          ? 'The map shows roughly where.'
          : 'The map knows it better now.'
      }`,
    )
  }, [isLoaded, clues, pet])

  // How it ended, for whoever did not see it.
  const nameOf = (id: string) =>
    id === myId ? 'You' : (partner?.name ?? 'Somebody')
  const petIs = game?.petAt?.at
  const ends = {
    walk: walk && { id: walk.id, by: walk.by },
    lost: lost !== null,
    petIs,
  }
  const seenEnds = useRef<typeof ends | null>(null)
  useEffect(() => {
    if (!isLoaded || !petIs) return
    const before = seenEnds.current
    seenEnds.current = ends
    if (!before) return
    if (before.lost && walk)
      setNote(`${nameOf(walk.by)} found ${pet}. ${pet} was not impressed.`)
    else if (petIs !== 'flat') return
    else if (before.lost) setNote(`${pet} came home alone.`)
    else if (before.walk) {
      const wasMine = before.walk.by === myId
      const { state } = (wasMine ? game?.doing : partner?.doing) ?? {}
      if (state === 'jail')
        setNote(`${pet} is home. The police do not take pets.`)
      else if (wasMine || place !== 'flat') setNote(`${pet} is home again.`)
    }
  }, [isLoaded, walk?.id, ends.lost, petIs])

  // The middle of the area may be somebody's living room.
  const area = useMemo(
    () =>
      lost && isAreaKnown(lost) ? standable(lost.near, canStand, 60) : null,
    // Only out there is it known where one can stand.
    [lost?.at, clues, place],
  )

  const isInside = mine && walk.how === 'lead' && waitsAt(place) !== null
  useEffect(() => {
    if (isInside) setNote(`${pet} waits outside. No pets in there.`)
  }, [isInside, pet])
  // Whatever it was doing out there, nobody is there to answer it any more.
  const unanswered = isInside && !happening?.ends ? happening?.id : undefined
  useEffect(() => {
    if (unanswered)
      void answer({ id: unanswered, how: 'gone' }).catch(() => undefined)
  }, [unanswered, answer])

  // Coming in through the door is the end of it, and so are work and bed.
  const isBack = mine && (place === 'flat' || !free)
  useAfter(isBack, free ? STAYS_IN_HALL_MS : 0, () => {
    if (walk) void comeHome({ id: walk.id }).catch(() => undefined)
  })

  // The carrier goes where the cat goes. Put it down, and the cat gets out.
  const inCarrier = mine && walk.how === 'carrier'
  const hasCarrier = carrying === CARRIER
  const hadCarrier = useRef(false)
  useEffect(() => {
    const game = latest.current
    if (!game) return
    if (!inCarrier) {
      hadCarrier.current = false
      if (hasCarrier) game.carry(null)
    } else if (hasCarrier) hadCarrier.current = true
    else if (!hadCarrier.current) game.carry(CARRIER)
    else {
      hadCarrier.current = false
      void letOut().catch(() => undefined)
    }
  }, [inCarrier, hasCarrier, letOut])

  // Hand in hand.
  const { hands, offer, coffee } = state?.stroll ?? {}
  const holds =
    hands !== undefined &&
    myId !== undefined &&
    (hands.lead === myId || hands.follow === myId)
  /** There is a hand to take, which is not on the wheel of a car. */
  const hasHand =
    beside !== null &&
    !isRiding &&
    !isSeat(beside.gesture?.id) &&
    !isKind(beside.gesture?.id)
  const touches =
    holds &&
    hasHand &&
    place === 'town' &&
    beside !== null &&
    free &&
    seat === null &&
    beside.gesture?.id.startsWith('sit') !== true &&
    partner?.doing.state === 'free'
  const release = () => void letGo().catch(() => undefined)
  useAfter(holds && !touches, HAND_WAITS_MS, release)
  const onBench =
    seat?.group.startsWith('bench-') === true &&
    beside?.gesture?.id.startsWith('sit') === true &&
    Math.hypot(seat.x - beside.x, seat.z - beside.z) < 0.9
  const isTogether = touches || onBench
  useEffect(() => {
    if (!isTogether) return
    const tell = () => void together().catch(() => undefined)
    tell()
    const timer = setInterval(tell, TELL_TOGETHER_EVERY_MS)
    return () => clearInterval(timer)
  }, [isTogether, together])

  // A cup for everybody who was there.
  const cupAt = myId && coffee?.cups.includes(myId) ? coffee.at : null
  const seenCup = useRef<number | null | undefined>(undefined)
  useEffect(() => {
    if (!isLoaded) return
    const before = seenCup.current
    seenCup.current = cupAt
    if (before === undefined || !cupAt || before === cupAt) return
    if (latest.current && !latest.current.carrying) latest.current.carry(COFFEE)
  }, [isLoaded, cupAt])
  useAfter(carrying === COFFEE, CUP_EMPTY_AFTER_MS, () => {
    if (latest.current?.carrying === COFFEE) latest.current.carry(null)
  })

  if (!game || !state) return null
  const { run, house, petAt, outfit } = game
  const isCat = house.species === 'cat'

  const setOut = async (how: How) => {
    const { flat } = house
    if (flat === null || !(await run(() => start({ how })))) return
    game.carry(how === 'carrier' ? CARRIER : null)
    game.go('stairs', onLanding(flat, outfit))
  }
  const act = (how: Parameters<typeof answer>[0]['how']) => {
    if (happening) void run(() => answer({ id: happening.id, how }))
  }
  /** What the lead says by itself. It must not wait for anything else you do. */
  const say = (how: Parameters<typeof answer>[0]['how']) => () => {
    if (happening) void answer({ id: happening.id, how }).catch(() => undefined)
  }
  /** Down to the ground, and then something comes of it, unless you walk off. */
  const reachDown = (
    at: { x: number; z: number },
    ms: number,
    what: () => void,
  ) => {
    walker.turn = Math.atan2(at.x - walker.x, at.z - walker.z)
    game.pose('bend')
    const { doing } = mover
    setTimeout(() => {
      if (doing?.id !== 'bend' || mover.doing !== doing) return
      latest.current?.pose(null)
      what()
    }, ms)
  }

  const isOffered =
    offer !== undefined &&
    offer.by === partner?.id &&
    now - offer.at < HAND_HELD_OUT_MS &&
    beside !== null
  const spots: Array<Spot> = []
  if (place === 'flat' && free && !walk) {
    if (
      !wash &&
      (petAt === null || petAt.at === 'flat' || petAt.at === 'lap')
    ) {
      spots.push({
        ...SHARED_PLACES.door,
        id: 'walkies-lead',
        label: `Walk ${pet}`,
        run: () => void setOut('lead'),
      })
      if (isCat)
        spots.push({
          ...SHARED_PLACES.door,
          id: 'walkies-carrier',
          label: `Take ${pet} in the carrier`,
          run: () => void setOut('carrier'),
        })
    }
  }
  const ongoing = happening && !happening.ends ? happening : null
  if (place === 'town' && free && !seat) {
    if (ongoing && mine) {
      const onPet = (id: string, label: string, act: () => void): Spot => ({
        id: `walkies-${id}`,
        group: 'walkies-pet',
        name: pet,
        get x() {
          return ongoing.kind === 'sit' ? sitAt(ongoing).x : pal.x
        },
        get z() {
          return ongoing.kind === 'sit' ? sitAt(ongoing).z : pal.z
        },
        // In front of its feet, or it covers what you came to see.
        y: ongoing.kind === 'sit' ? -0.2 : 0.05,
        reach: 2.8,
        // Over in a moment, whoever walks past. A cat that sits has time.
        ...(ongoing.kind !== 'sit' && { rank: 1 as const }),
        label,
        run: act,
      })
      if (ongoing.kind === 'smell')
        spots.push(onPet('hold', 'Hold on', () => act('hold')))
      if (ongoing.kind === 'meet' && !ongoing.tight)
        spots.push(onPet('tight', 'Hold tight', () => act('tight')))
      if (ongoing.kind === 'sit')
        spots.push(
          onPet('coax', 'Ask nicely', () =>
            reachDown(sitAt(ongoing), COAXING_TAKES_MS, () => act('coax')),
          ),
          onPet('pull', 'Pull', () => act('pull')),
          onPet('carry', 'Into the carrier', () => act('carry')),
        )
      if (ongoing.kind === 'pile')
        spots.push({
          id: 'walkies-bag',
          ...pileAt(ongoing),
          y: 0.35,
          // The lead lets you stand a little further off than usual.
          reach: 2.6,
          // Leaving it costs you, so only a hand held out goes first.
          ...(!isOffered && { rank: 1 as const }),
          label: 'Pick it up',
          run: () =>
            reachDown(pileAt(ongoing), BENDS_DOWN_FOR_MS, () => act('bag')),
        })
    }
    const hasMet =
      walk?.metAt !== undefined && now - walk.metAt < MEET_BISMARCK_AGAIN_MS
    if (mine && !happening && !hasMet && walk.how === 'lead')
      spots.push({
        id: 'walkies-sniff',
        group: 'people-dogwalker',
        name: nameOfPerson('dogwalker'),
        get x() {
          return bodyOf('dogwalker').x
        },
        get z() {
          return bodyOf('dogwalker').z
        },
        y: 0.3,
        reach: 2.1,
        label: 'Let them sniff',
        run: () => void run(() => meetBismarck()),
      })
    for (const pile of state.piles)
      if (now - pile.at < PILE_STAYS_MS)
        spots.push({
          id: `walkies-pile-${pile.at}`,
          get x() {
            return pileAt(pile).x
          },
          get z() {
            return pileAt(pile).z
          },
          y: 0.35,
          reach: 1.1,
          label: 'Pick it up after all',
          run: () =>
            reachDown(
              pileAt(pile),
              BENDS_DOWN_FOR_MS,
              () => void run(() => cleanUp({ at: pile.at })),
            ),
        })
    if (lost)
      spots.push({
        id: 'walkies-find',
        ...HIDEOUTS[lost.hideout],
        y: 0.9,
        // A cat lets nobody come close who does not come on tiptoe.
        get reach() {
          if (!isCat) return DOG_HEARS_WITHIN_M
          return mover.crouching || lost.bolts >= MAX_BOLTS ? 1.7 : 0
        },
        label: isCat ? `Pick up ${pet}` : `Call ${pet}`,
        run: () => {
          if (!isCat) game.pose('wave')
          void run(() => find({ id: lost.id }))
        },
      })
    if (beside && hasHand && partner?.doing.state === 'free') {
      spots.push({
        id: 'walkies-hand',
        group: 'partner',
        name: partner.name,
        x: beside.x,
        z: beside.z,
        y: 2.05,
        reach: 1.7,
        first: isOffered,
        // Held out, it is what you want. Held, it is always the closest thing.
        ...(isOffered ? { rank: 1 } : holds && { rank: -1 }),
        label: holds
          ? 'Let go'
          : isOffered
            ? `Take ${partner.name}’s hand`
            : 'Hold hands',
        run: () =>
          holds
            ? release()
            : void run(async () => {
                await takeHand()
                if (!isOffered) setNote(`${partner.name} has to take it.`)
              }),
      })
    }
    BENCH_SPOTS.forEach(({ group, x, z }) =>
      spots.push({
        id: `walkies-${group}`,
        x,
        z,
        y: 0.8,
        reach: 2.2,
        label: 'Sit down',
        run: () => game.sit(group),
      }),
    )
    const cafeClosed = closedNow('cafe', now)
    const buy = (both: boolean): Spot => ({
      ...CAFE,
      id: `walkies-coffee-${both}`,
      group: 'walkies-cafe',
      name: 'Café',
      y: 1.3,
      label:
        cafeClosed ??
        (both
          ? `Two coffees, €${2 * COFFEE_PRICE}`
          : `Coffee to go, €${COFFEE_PRICE}`),
      off: cafeClosed !== null,
      run: () => !cafeClosed && void run(() => buyCoffee({ both })),
    })
    const isHere =
      beside && Math.hypot(beside.x - CAFE.x, beside.z - CAFE.z) < 8
    spots.push(...(isHere && !cafeClosed ? [buy(true)] : []), buy(false))
  }

  /** The door it sits at, while your partner is behind it. */
  const door =
    walk?.how === 'lead' && !mine ? waitsAt(partner?.spot?.place) : null
  const pins: Array<MapPin> = []
  if (lost && area)
    pins.push({
      id: 'walkies-lost',
      name: pet,
      detail: 'Somewhere round here',
      ...area,
      stays: true,
      strong: true,
    })
  else if (walk && !mine && (door || partner?.spot?.place === 'town'))
    pins.push({
      id: 'walkies-out',
      name: pet,
      detail: door ? 'Waits outside' : `With ${partner?.name}`,
      ...(door ?? { x: partner!.spot!.x, z: partner!.spot!.z }),
      y: 5,
    })

  const onLead = walk !== null && walk.how === 'lead' && isWithUs
  const outside = onLead && (
    // Found in the street, its model is new there, and nothing else should blink.
    <Suspense>
      <Companion
        key={walk.id}
        look={house.look}
        partner={mine ? null : beside}
        now={place === 'town' ? happening : undefined}
        // Whoever was taken by the hand has only the left one free.
        side={touches && hands?.follow === walk.by ? 'L' : 'R'}
        onStairs={place === 'stairs'}
      />
    </Suspense>
  )
  return {
    spots,
    pins,
    scenes: {
      flat: (
        <>
          {!walk && (!lost || trail) && <Hook />}
          {trail && now - lost.at < LEFT_JUST_NOW_MS && (
            <Suspense>
              <SlipsOut key={lost.id} look={house.look} />
            </Suspense>
          )}
        </>
      ),
      stairs: outside,
      jail: outside,
      town: (
        <>
          {outside}
          {door && <Waiting look={house.look} at={door} />}
          {happening && mine && onLead && free && (
            <Pull
              key={happening.id}
              now={happening}
              isLed={touches && hands?.follow === myId}
              onAlong={say('along')}
              onHold={say('hold')}
              onGone={say('gone')}
              onKneel={say('coax')}
            />
          )}
          {onLead && happening?.who && happening.who !== 'bismarck' && (
            <Stranger key={happening.who + happening.id} now={happening} />
          )}
          <Piles
            piles={[
              ...state.piles.filter(({ at }) => now - at < PILE_STAYS_MS),
              // It takes a moment.
              ...(ongoing?.kind === 'pile' && now - ongoing.at > 4_000
                ? [ongoing]
                : []),
            ]}
          />
          {lost && (
            <Suspense>
              <Runaway
                look={house.look}
                lost={lost}
                onStartle={() =>
                  void startle({ id: lost.id, bolts: lost.bolts }).catch(
                    () => undefined,
                  )
                }
              />
            </Suspense>
          )}
          {touches && beside && hands && (
            <Hands
              key={hands.at}
              partner={beside}
              leads={hands.lead === myId}
              isFull={carrying !== null || beside.carrying !== null}
              onLetGo={release}
            />
          )}
        </>
      ),
    },
    icon: lost
      ? {
          label: `${pet} is gone`,
          Icon: PawIcon,
          urgent: true,
          detail: trail?.next
            ? `Ask ${nameOfPerson(trail.next)} about it.`
            : area
              ? 'Listen for it where the map says.'
              : 'Look round town, and listen.',
          run: () => {
            if (trail?.next) return game.openMap()
            setNote(
              isCat
                ? 'Listen, and do not run. C keeps you low.'
                : `Listen, and call when ${pet} can hear you.`,
            )
          },
        }
      : walk
        ? {
            label: mine
              ? `${pet} is out with you`
              : `${pet} is out with ${partner?.name ?? 'somebody'}`,
            Icon: PawIcon,
            run: () => {
              call(findPetLook(house.look).species, 0.6)
              setNote(
                mine
                  ? ongoing?.kind === 'sit'
                    ? `Ask ${pet} nicely. C gets you down there.`
                    : `Bring ${pet} home whenever you like.`
                  : `${partner?.name ?? 'Somebody'} has the lead.`,
              )
            },
          }
        : null,
    notice: isOffered && !holds ? `${partner!.name} holds out a hand` : note,
  }
}
