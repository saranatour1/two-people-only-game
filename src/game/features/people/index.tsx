import { useMutation } from 'convex/react'
import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { api } from '~/lib/api'
import { isHere } from '../../../../convex/lib/arrivals'
import {
  ERRAND_PLACES,
  errandOf,
  findErrand,
  isErrandPlace,
  isOpen,
} from '../../../../convex/lib/errands'
import type { Errand, ThingId } from '../../../../convex/lib/errands'
import {
  EMPTIES,
  EMPTY_BOTTLE_OFFER,
  drinkOf,
} from '../../../../convex/lib/empties'
import {
  HUSH_MONEY,
  LOYAL,
  NEXT_CALL_AFTER_MS,
} from '../../../../convex/lib/witnesses'
import {
  FOLK,
  STRANGER,
  findEgg,
  withSpeciesName,
  withFlatsNames,
  levelOf,
  moodOf,
  payFor,
  wantsHelp,
} from '../../../../convex/lib/people'
import { hourAt } from '../../../../convex/lib/clock'
import { EGGS } from '../../../../convex/lib/eggs'
import { BOTTLES } from '../../../../convex/lib/sleep'
import type { BottleId } from '../../../../convex/lib/sleep'
import { TOWNSPEOPLE } from '../../../../convex/lib/townspeople'
import { useLooksOut } from '../../outdoors/viewer'
import { EyeIcon, PersonIcon, PinIcon, WorkIcon } from '../../ui/icons'
import { FetchingSheet } from '../../ui/paws'
import { useNow } from '../../use-now'
import { beside, stairsHeight } from '../../world/levels'
import type { Spot } from '../../world/spot'
import {
  FRONT_DOOR,
  LIVING_ROOM_WINDOW,
  isAtFrontDoor,
} from '../../outdoors/places'
import { makeMove, walker } from '../../world/walker'
import { handsFree } from '../feature'
import type { Feature, MapPin } from '../feature'
import { BOWL } from '../death/use-bowl'
import { formatCents } from '../sleep/money'
import { GROUP as FRIDAY_TABLE, behindRegular } from '../friday/places'
import { useNews } from '../use-news'
import { useCalling } from './calling'
import { blocksOf, eggsOut } from './eggs'
import { ERRAND_SPOTS } from './errand-spots'
import { ARRIVAL, inPark } from '../heidepark/layout'
import { bodyOf, theirTime, worldNow } from './folk'
import { COOKIES, useCookies } from './use-cookies'
import { useLevels } from './use-levels'
import { useMoments } from './use-moments'
import { STOOL_BLOCK } from './stool'
import { useWitnesses } from './witnesses'
import type { Speech } from './folk'
import { DOOR_OPEN_MS, HER, HER_BLOCK, WINDOW, herDay } from './grandma'
import { capital, formatMoney } from '~/lib/format'
import { useHome } from '../../use-home'
import { onDemand } from '../../ui/on-demand'

const AskSheet = onDemand(async () => (await import('./ask-sheet')).AskSheet)
const FriendsSheet = onDemand(
  async () => (await import('./friends-sheet')).FriendsSheet,
)

const Crowd = lazy(() => import('./crowd'))
const Doorway = lazy(() => import('./doorway'))
const Plate = lazy(() =>
  import('./cookies').then(({ Plate }) => ({ default: Plate })),
)
const Stool = lazy(() =>
  import('./cookies').then(({ Stool }) => ({ default: Stool })),
)
const Crumbs = lazy(() =>
  import('./cookies').then(({ Crumbs }) => ({ default: Crumbs })),
)
const Thing = lazy(() =>
  import('./things').then(({ Thing }) => ({ default: Thing })),
)
const Lodger = lazy(() =>
  import('./things').then(({ Lodger }) => ({ default: Lodger })),
)
const Bottle = lazy(() =>
  import('../sleep/things').then(({ Bottle }) => ({ default: Bottle })),
)
const Restyle = lazy(() =>
  import('./restyle').then(({ Restyle }) => ({ default: Restyle })),
)

const NOTE_MS = 6_000
const NOTICES_MS = 3_500
const SEES_INTO_WINDOW_WITHIN_M = 30
const ACROSS_TABLE_M = 0.5
const readingTime = (text: string) => 2_200 + text.length * 55

const WIDTHS: Record<ThingId, number> = {
  rolls: 0.25,
  letter: 0.26,
  coffee: 0.1,
  gadget: 0.18,
  radio: 0.35,
  card: 0.17,
  book: 0.25,
  drops: 0.13,
  pumpkin: 0.22,
  cake: 0.3,
  flour: 0.22,
  binoculars: 0.2,
  poster: 0.4,
  milk: 0.12,
  takeaway: 0.24,
  parcel: 0.32,
  bag: 0.1,
  saddle: 0.2,
  can: 0.24,
}
const OURS = 'people-'
const itemOf = (thing: ThingId) => `${OURS}${thing}`
const bottleOf = (id: BottleId) => `${OURS}drink-${id}`

type Said = Omit<Speech, 'id' | 'count'>

function useFor<T>(howLong: (value: T) => number) {
  const [value, setValue] = useState<T | null>(null)
  const latest = useRef(howLong)
  latest.current = howLong
  useEffect(() => {
    if (value === null) return
    const timer = setTimeout(() => setValue(null), latest.current(value))
    return () => clearTimeout(timer)
  }, [value])
  return [value, setValue] as const
}

const usePeople: NonNullable<Feature['use']> = (game) => {
  const town = useHome(
    'people',
    game ? { householdId: game.house._id } : 'skip',
  )
  const trail = useHome(
    'walkies',
    game ? { householdId: game.house._id } : 'skip',
  )?.lost?.trail
  const talk = useMutation(api.people.talk)
  const takeFavour = useMutation(api.people.takeFavour)
  const declineFavour = useMutation(api.people.declineFavour)
  const handOver = useMutation(api.people.handOver)
  const leavePet = useMutation(api.people.leavePet)
  const fetchPet = useMutation(api.people.fetchPet)
  const returnBowl = useMutation(api.people.returnBowl)
  const takeEmpty = useMutation(api.people.takeEmpty)
  const findOne = useMutation(api.people.findOne)
  const askAbout = useMutation(api.missing.ask)
  const ringHers = useMutation(api.people.ring)
  const tellOn = useMutation(api.witnesses.tellOn)
  const talkOut = useMutation(api.witnesses.talkOut)
  const police = useHome(
    'police',
    game ? { householdId: game.house._id } : 'skip',
  )
  const now = useNow()
  const count = useRef(0)
  const [speech, setSpeech] = useFor<Speech>(({ says }) => readingTime(says))
  const [note, setNote] = useFor<string>(() => NOTE_MS)
  const [view, setView] = useState<
    'ask' | 'friends' | { styling: string } | null
  >(null)

  const newsAt = town?.news?.at
  const homeId = game?.house._id
  const seen = useRef<{ homeId?: string; at: number }>({ at: 0 })
  useEffect(() => {
    if (!town) return
    const before = seen.current
    seen.current = { homeId, at: newsAt ?? 0 }
    if (before.homeId === homeId && newsAt && newsAt > before.at)
      setNote(town.news!.text)
  }, [town, homeId, newsAt, setNote])

  const looksOut = useLooksOut()
  const found = town?.eggs.includes('window')
  const notice = useRef<() => Promise<unknown>>(null)
  useEffect(() => {
    if (!looksOut || found !== false) return
    const timer = setTimeout(() => void notice.current?.(), NOTICES_MS)
    return () => clearTimeout(timer)
  }, [looksOut, found])

  const discover = useRef<(eggId: string) => Promise<boolean>>(null)
  useMoments(
    game,
    town?.eggs,
    async (eggId) => (await discover.current?.(eggId)) ?? false,
  )
  const hasGnome = town?.eggs.includes('gnome') ?? false
  const gnomeLeft = useRef(false)
  if (game && game.place !== 'town') gnomeLeft.current = hasGnome

  const her = herDay(theirTime('grandma'), {
    minds: game?.petAt?.at === 'grandma',
    fetchedAt: (town?.fetchedAt ?? 0) / 1000,
  })
  const isHome = her.at === 'window' || her.at === 'home'
  const hersOpen = isHome && now - (town?.rangAt ?? 0) < DOOR_OPEN_MS
  const hersInTown = her.at === 'out' || (her.at === 'window' && !hersOpen)
  const wasOpen = useRef(false)
  const onStairs = game?.place === 'stairs'
  useEffect(() => {
    if (wasOpen.current && her.at === 'way' && onStairs)
      setNote('“I have to go. Things are happening.”')
    wasOpen.current = hersOpen
  }, [hersOpen, her.at, onStairs, setNote])

  const errand = findErrand(town?.favour)
  const payOf = (one: Errand) => payFor(one, town?.known[one.from] ?? STRANGER)
  const asked = useNews(town && town.ask)
  const isFree = game?.doing.state === 'free'
  const favours = game !== null && isHere(game.house.arrived, 'favours')
  const drinkIn = (id: string) =>
    bodyOf(id).sits ? null : drinkOf(id, now, town?.empties[id])
  const hasEmpty = (id: string) =>
    drinkIn(id)?.isEmpty === true &&
    moodOf(town?.known[id] ?? STRANGER) !== 'fedUp'
  useCalling({
    isListening:
      game?.place === 'town' && isFree && !game.isOpen && !errand && !speech,
    now,
    wants: (id) =>
      (hasEmpty(id) && handsFree(game?.carrying)) ||
      (favours &&
        (id !== 'grandma' || hersInTown) &&
        wantsHelp(town?.known[id] ?? STRANGER, now)),
    onCall: (id) => {
      const says =
        hasEmpty(id) && handsFree(game?.carrying)
          ? EMPTY_BOTTLE_OFFER
          : `Have you got a minute? There is ${formatMoney(payOf(errandOf(id, now)!))} in it.`
      setSpeech({
        id,
        says,
        feels: 'glad',
        liked: false,
        count: ++count.current,
      })
    },
  })

  const talkTo = async (id: string, question: () => Promise<Said>) => {
    let answer: Said | undefined
    const worked =
      (await game?.run(async () => {
        answer = await question()
      })) ?? false
    if (worked && answer) setSpeech({ id, ...answer, count: ++count.current })
    return worked
  }
  const cookies = useCookies({
    game,
    town,
    now,
    isHome,
    inTown: hersInTown,
    isTalking: speech !== null,
    say: (said) =>
      setSpeech({ id: 'grandma', ...said, count: ++count.current }),
    ask: (question) => talkTo('grandma', question),
    note: setNote,
    ring: () => void ringHers().catch(() => undefined),
  })

  const nameOf = (id: string) =>
    town?.changed[id]?.name ?? TOWNSPEOPLE.find((one) => one.id === id)!.name
  const levelNews = useLevels(homeId, town?.known, nameOf)
  const isWarned = useRef(false)
  const [explained, setExplained] = useState<string | null>(null)
  const { watching, caller, persuade } = useWitnesses({
    isOn:
      game !== null &&
      isFree &&
      isHere(game.house.arrived, 'police') &&
      police != null &&
      !police.visit &&
      now - (police.toldAt ?? 0) >= NEXT_CALL_AFTER_MS,
    isInTown: game?.place === 'town',
    known: town?.known ?? {},
    grandma:
      her.at === 'out'
        ? 'street'
        : her.at === 'window' && !hersOpen
          ? 'window'
          : null,
    onLook: (id) => {
      if (isWarned.current) return
      isWarned.current = true
      setNote(`${nameOf(id)} is watching you. Behave, or get out of sight.`)
    },
    onCall: (id) => {
      setExplained(null)
      setNote(`${nameOf(id)} is calling the police. Quick, talk to them.`)
    },
    onQuiet: (id) =>
      setSpeech({
        id,
        says: LOYAL,
        feels: 'fine',
        liked: false,
        count: ++count.current,
      }),
    onTold: (personId, kind) =>
      void tellOn({ personId, kind }).catch(() => undefined),
  })

  if (!game || !town) return null
  const { place, house, carrying, petAt, run } = game
  const hasExplained = explained !== null && explained === caller

  const lookOf = (id: string) => town.changed[id]?.look ?? FOLK[id].look

  const ask = async (id: string, question: () => Promise<Said>) => {
    const worked = await talkTo(id, question)
    if (worked && id === 'grandma' && place === 'stairs')
      void run(() => ringHers())
    return worked
  }

  const hasIt = errand !== undefined && carrying === itemOf(errand.thing)
  const call =
    town.ask && isOpen(town.ask, now) && !errand
      ? findErrand(town.ask.errand)
      : undefined

  const whereSheIs = {
    window: 'at her window',
    home: 'at home, so ring',
    way: 'somewhere on the stairs',
    out: 'out on the street',
  }[her.at]

  const whereIs = (id: string) =>
    id === 'grandma'
      ? whereSheIs
      : bodyOf(id).sits
        ? 'at the table by the pub'
        : worldNow(id) === 'park'
          ? 'at Heide Park'
          : FOLK[id].where
  const directions = (to: string) =>
    isErrandPlace(to)
      ? `to ${ERRAND_PLACES[to].name}`
      : `to ${nameOf(to)}, ${whereIs(to)}`
  const back = (next: Errand) =>
    errand && hasIt && errand.id !== next.id
      ? `${nameOf(errand.from)} takes the ${errand.name} back. `
      : ''
  const take = (next: Errand) => {
    const { thing, name, to } = next
    game.carry(itemOf(thing))
    setNote(
      `${back(next)}Bring the ${name} ${directions(to)}. The map shows the way.`,
    )
  }
  const begin = (next: Errand, isHere: boolean) => {
    if (isHere && !next.at) return take(next)
    if (carrying?.startsWith(OURS)) game.carry(null)
    const where = next.at
      ? ERRAND_PLACES[next.at].where
      : `from ${nameOf(next.from)}, ${whereIs(next.from)}`
    setNote(
      `${back(next)}Get the ${next.name} ${where}. The map shows the way.`,
    )
  }

  const isAtTable = game.seat?.group === FRIDAY_TABLE
  const spotsFor = (
    id: string,
    at: {
      readonly x: number
      readonly z: number
      y: number
      reach: number
      away?: Spot['away']
    },
  ): Array<Spot> => {
    const isAcrossTable = isAtTable && bodyOf(id).sits
    const move = isAcrossTable ? () => undefined : makeMove
    const known = town.known[id] ?? STRANGER
    const action = (what: string, label: string, act: () => void): Spot => ({
      id: `people-${id}-${what}`,
      group: `people-${id}`,
      name: nameOf(id),
      note: levelOf(known).name,
      get x() {
        return at.x
      },
      get z() {
        return at.z
      },
      y: at.y,
      reach: at.reach,
      away: at.away,
      label,
      run: act,
    })
    const spots: Array<Spot> = []
    if (caller === id) {
      const talkThemOut = (pay: boolean) => () =>
        void persuade(id, async () => {
          let hangsUp = false
          await ask(id, async () => {
            const said = await talkOut({ personId: id, pay })
            hangsUp = said.hangsUp
            return said
          })
          return hangsUp
        })
      if (!hasExplained)
        spots.push(
          action('explain', 'Explain yourself', () => {
            setExplained(id)
            move('shrug')
            talkThemOut(false)()
          }),
        )
      spots.push(
        action(
          'hush',
          `Give them ${formatMoney(HUSH_MONEY)}`,
          talkThemOut(true),
        ),
      )
    }
    if (errand && hasIt && errand.to === id)
      spots.push(
        action('give', `Hand over the ${errand.name}`, async () => {
          if (!(await ask(id, () => handOver({ to: id })))) return
          game.carry(null)
          setNote(`${formatMoney(payOf(errand))} for the ${errand.name}.`)
        }),
      )
    if (trail)
      spots.push(
        action(
          'seen',
          `Ask about ${house.petName}`,
          () => void ask(id, () => askAbout({ personId: id })),
        ),
      )
    if (hasEmpty(id) && handsFree(carrying)) {
      const { name, cents } = BOTTLES[EMPTIES[id].bottle]
      const thing = name.toLowerCase()
      spots.push(
        action('empty', `Take the empty ${thing}`, async () => {
          if (await ask(id, () => takeEmpty({ personId: id })))
            setNote(`${name}, ${formatCents(cents)} Pfand. It is in your bag.`)
        }),
      )
    }
    if (id === 'grandma')
      spots.push(
        ...cookies.withHer.map(({ what, label, act }) =>
          action(what, label, act),
        ),
      )
    if (id === 'grandma' && carrying === BOWL)
      spots.push(
        action('bowl', 'Give the bowl back', async () => {
          if (!(await ask(id, () => returnBowl()))) return
          game.carry(null)
        }),
      )
    if (id === 'grandma' && place === 'stairs') {
      if (petAt?.at === 'grandma')
        spots.push(
          action(
            'fetch',
            `Take ${house.petName} home`,
            () => void ask(id, () => fetchPet()),
          ),
        )
      else if (petAt?.at === 'flat' && !cookies.isMad)
        spots.push(
          action(
            'leave',
            `Leave ${house.petName} with her`,
            () => void ask(id, () => leavePet()),
          ),
        )
    }
    spots.push(
      action(
        'chat',
        'Chat',
        () => void ask(id, () => talk({ personId: id, how: 'chat' })),
      ),
      action('greet', 'Say moin', () => {
        move('wave')
        void ask(id, () => talk({ personId: id, how: 'greet' }))
      }),
    )
    const next = errandOf(id, now)
    if (errand?.from === id) {
      if (!hasIt && !errand.at)
        spots.push(
          action('again', `Take the ${errand.name}`, () => take(errand)),
        )
    } else if (favours && next && wantsHelp(known, now))
      spots.push(
        action('help', `Do a favour, ${formatMoney(payOf(next))}`, async () => {
          if (await ask(id, () => takeFavour({ errandId: next.id })))
            begin(next, true)
        }),
      )
    const isFedUp = moodOf(known) === 'fedUp'
    spots.push(
      action('tease', isFedUp ? 'Insult (illegal)' : 'Tease', async () => {
        move('laugh')
        const worked = await ask(id, () => talk({ personId: id, how: 'tease' }))
        if (worked && isFedUp)
          setNote('Insults are a crime in Germany. Somebody wrote yours down.')
      }),
      action('style', 'Change their look', () => {
        setView({ styling: id })
        game.open()
      }),
    )
    return isAcrossTable
      ? spots.map((one) => ({ ...one, label: `${nameOf(id)}: ${one.label}` }))
      : spots
  }

  const look = (eggId: string) => async () => {
    if (!(await run(() => findOne({ eggId })))) return false
    const found = new Set([...town.eggs, eggId]).size
    const text = withFlatsNames(findEgg(eggId)!.found, town.changed)
    setNote(
      found === EGGS.length
        ? `${text} That was the last one. You see everything. Grandma is worried about her job.`
        : `${text} ${found}\u00a0of\u00a0${EGGS.length}`,
    )
    return true
  }

  discover.current = async (eggId) => isFree && look(eggId)()

  const { x: herX, z: herZ } = bodyOf('grandma')
  const seesYou =
    (her.at === 'window' && !hersOpen) ||
    (her.at === 'out' &&
      Math.hypot(herX - LIVING_ROOM_WINDOW.x, herZ - LIVING_ROOM_WINDOW.z) <
        SEES_INTO_WINDOW_WITHIN_M)
  notice.current = seesYou
    ? look('window')
    : async () =>
        setNote(`${nameOf('grandma')} is not at her window. Enjoy it.`)

  const ring = () => {
    if (isHome) {
      void run(() => ringHers())
      const { says, feels } =
        her.at === 'window'
          ? {
              says: 'I saw you on the stairs. Come here.',
              feels: 'glad' as const,
            }
          : her.asleep
            ? {
                says: 'At this hour? I was awake anyway.',
                feels: 'fine' as const,
              }
            : {
                says: 'It is Mittagsruhe. Even I am quiet.',
                feels: 'cross' as const,
              }
      setSpeech({
        id: 'grandma',
        says,
        feels,
        liked: false,
        count: ++count.current,
      })
      return
    }
    const minutes = Math.max(1, Math.ceil((her.until - now / 1000) / 60))
    setNote(
      `Nobody opens. ${nameOf('grandma')} is ${her.where}. Back in ${minutes}\u00a0min.`,
    )
  }

  const eggs = eggsOut(town.eggs, hourAt(now)).filter(
    ({ id }) => id !== 'gnome' || !gnomeLeft.current,
  )
  const spots: Array<Spot> = eggs
    .filter((egg) => egg.place === place)
    .map(({ id, x, z, y }) => ({
      id: `people-egg-${id}`,
      x,
      z,
      y,
      reach: place === 'town' ? 1.7 : 0.9,
      label: 'Look',
      run: look(id),
    }))
  spots.push(...cookies.spots)
  if (place === 'stairs') {
    const at = { x: HER.x + 0.5, z: HER.z + 0.15, y: 1.15, reach: 1.2 }
    if (hersOpen) spots.push(...spotsFor('grandma', at))
    else
      spots.push({
        ...at,
        id: 'people-ring',
        name: nameOf('grandma'),
        label: `Ring at ${nameOf('grandma')}’s`,
        run: ring,
      })
  }
  if (place === 'town')
    for (const id of Object.keys(FOLK)) {
      if (id === 'grandma' && !hersInTown) continue
      spots.push(
        ...(id === 'grandma' && her.at === 'window'
          ? spotsFor(id, { ...WINDOW.below, y: 0.45 })
          : spotsFor(id, {
              get x() {
                return bodyOf(id).x
              },
              get z() {
                return bodyOf(id).z
              },
              y: 0.3,
              reach: 2.1,
              away: (you) => {
                if (id === 'grandma' && caller !== id && isAtFrontDoor(you))
                  return Infinity
                const { x, z, sits, rides } = bodyOf(id)
                if (rides) return Infinity
                const away = Math.hypot(x - you.x, z - you.z)
                return sits && isAtTable ? away - ACROSS_TABLE_M : away
              },
            })),
      )
    }

  const placeOf = (id: string) =>
    id === 'grandma' && her.at === 'home' ? FRONT_DOOR : bodyOf(id)

  const visit = (id: string) =>
    id !== 'grandma' && bodyOf(id).sits
      ? () => game.go('town', beside(behindRegular(bodyOf(id)), game.outfit))
      : worldNow(id) === 'park' && !inPark(walker)
        ? () => game.go('town', beside(ARRIVAL, game.outfit))
        : undefined

  const goal = errand && (hasIt ? errand.to : (errand.at ?? errand.from))
  const pins: Array<MapPin> = []
  if (trail?.next) {
    const { x, z } = placeOf(trail.next)
    pins.push({
      id: 'people-seen',
      name: nameOf(trail.next),
      detail: `May have seen ${house.petName}`,
      Icon: PersonIcon,
      x,
      z,
      stays: true,
      strong: true,
      run: visit(trail.next),
    })
  }
  if (errand && goal) {
    const isPlace = isErrandPlace(goal)
    const { x, z } = isPlace ? ERRAND_SPOTS[goal] : placeOf(goal)
    pins.push({
      id: 'people-favour',
      name: isPlace
        ? capital(ERRAND_PLACES[goal].name.replace(/^the /, ''))
        : nameOf(goal),
      detail: hasIt ? `Gets the ${errand.name}` : `Has the ${errand.name}`,
      Icon: isPlace ? PinIcon : PersonIcon,
      x,
      z,
      stays: true,
      strong: true,
      run: isPlace ? undefined : visit(goal),
    })
    if (isPlace && place === 'town' && isFree)
      spots.unshift({
        id: 'people-errand',
        x,
        z,
        y: 1.1,
        reach: 2.2,
        label:
          hasIt && errand.there
            ? errand.there.label
            : `Take the ${errand.name}`,
        run: hasIt
          ? async () => {
              let answer: Said | undefined
              const worked = await run(async () => {
                answer = await handOver({ to: goal })
              })
              if (!worked || !answer) return
              makeMove('bend')
              game.carry(null)
              setNote(`${answer.says} ${formatMoney(payOf(errand))}`)
            }
          : () => take(errand),
      })
  }
  const waiting = errand?.at && !hasIt ? errand : null

  const answerCall = async (yes: boolean) => {
    if (!call) return
    game.close()
    if (!yes) return void run(() => declineFavour())
    if (await run(() => takeFavour({ errandId: call.id }))) begin(call, false)
  }
  const sheet = () => {
    if (!game.isOpen || !view) return null
    if (view === 'ask')
      return (
        call && (
          <AskSheet
            name={nameOf(call.from)}
            says={withFlatsNames(
              withSpeciesName(call.ask, house.species),
              town.changed,
            )}
            pay={payOf(call)}
            onYes={() => void answerCall(true)}
            onNo={() => void answerCall(false)}
            onClose={game.close}
          />
        )
      )
    if (view === 'friends')
      return (
        <FriendsSheet
          folk={Object.keys(FOLK).map((id) => ({
            id,
            name: nameOf(id),
            look: lookOf(id),
            where: whereIs(id),
            known: town.known[id] ?? STRANGER,
          }))}
          hasFavours={favours}
          onClose={game.close}
        />
      )
    const id = view.styling
    return (
      <Suspense fallback={<FetchingSheet />}>
        <Restyle
          key={id}
          id={id}
          name={nameOf(id)}
          look={lookOf(id)}
          isChanged={Object.hasOwn(town.changed, id)}
          onClose={game.close}
        />
      </Suspense>
    )
  }

  const mess = (where: 'flat' | 'stairs' | 'town') =>
    cookies.crumbs?.place === where && (
      <Suspense>
        <group
          position-y={
            where === 'stairs'
              ? stairsHeight(cookies.crumbs.x, cookies.crumbs.z)
              : 0
          }
        >
          <Crumbs {...cookies.crumbs} />
        </group>
      </Suspense>
    )

  return {
    spots,
    pins,
    scenes: {
      flat: mess('flat') || undefined,
      town: (
        <>
          <Crowd
            eggs={eggs}
            isMad={cookies.looksMad}
            looks={Object.fromEntries(
              Object.keys(FOLK).map((id) => [id, lookOf(id)]),
            )}
            speech={speech}
            watching={watching}
            drinks={Object.fromEntries(
              Object.keys(EMPTIES).flatMap((id) => {
                const drink = drinkIn(id)
                return drink
                  ? [
                      [
                        id,
                        {
                          itemId: bottleOf(drink.bottle),
                          isEmpty: drink.isEmpty,
                          isYours: hasEmpty(id),
                        },
                      ],
                    ]
                  : []
              }),
            )}
            waiting={
              waiting?.at
                ? { thing: waiting.thing, ...ERRAND_SPOTS[waiting.at] }
                : null
            }
            her={her}
            atDoor={hersOpen}
          />
          {mess('town')}
        </>
      ),
      stairs: (
        <>
          <Doorway
            isMad={cookies.looksMad}
            look={lookOf('grandma')}
            name={nameOf('grandma')}
            isOpen={hersOpen}
            isHome={isHome}
            speech={speech?.id === 'grandma' ? speech : null}
            pet={petAt?.at === 'grandma' ? house.look : null}
          />
          <Suspense>
            <Stool full={cookies.onStool} />
          </Suspense>
          {hasGnome && (
            <Suspense>
              <Lodger />
            </Suspense>
          )}
          {mess('stairs')}
        </>
      ),
    },
    blocks: {
      stairs:
        hersOpen && Math.hypot(walker.x - HER.x, walker.z - HER.z) > 0.7
          ? [STOOL_BLOCK, HER_BLOCK]
          : [STOOL_BLOCK],
      town: blocksOf(eggs),
    },
    inHand:
      errand && hasIt
        ? {
            name: capital(errand.name),
            hint: `Take it ${directions(errand.to)}.`,
          }
        : cookies.inHand,
    icon: caller
      ? {
          label: `Stop ${nameOf(caller)}`,
          detail: 'They are calling the police about you.',
          Icon: EyeIcon,
          urgent: true,
        }
      : call && isFree
        ? {
            label: `Help ${nameOf(call.from)}`,
            detail: `They pay ${formatMoney(payOf(call))}.`,
            Icon: WorkIcon,
            run: () => {
              setView('ask')
              game.open()
            },
          }
        : null,
    apps: [
      {
        id: 'friends',
        label: 'Friends',
        group: 'together',
        Icon: PersonIcon,
        on: 'phone',
        run: () => {
          setView('friends')
          game.open()
        },
      },
    ],
    notice:
      ([levelNews, note].filter(Boolean).join(' ') || null) ??
      (asked && call
        ? `${nameOf(call.from)} needs a favour and pays ${formatMoney(payOf(call))}.`
        : null),
    sheet: sheet(),
  }
}

export const people: Feature = {
  use: usePeople,
  items: {
    [COOKIES]: { putBack: 'Put them back', width: 0.29, Body: Plate },
    ...Object.fromEntries(
      (Object.keys(BOTTLES) as Array<BottleId>).map((id) => [
        bottleOf(id),
        {
          putBack: null,
          width: 0.07,
          Body: () => <Bottle id={id} at={[0, 0, 0]} />,
        },
      ]),
    ),
    ...Object.fromEntries(
      (Object.keys(WIDTHS) as Array<ThingId>).map((id) => [
        itemOf(id),
        {
          putBack: 'Give it back',
          width: WIDTHS[id],
          Body: () => <Thing id={id} />,
        },
      ]),
    ),
  },
}
