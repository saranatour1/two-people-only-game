import { useMutation, useQuery } from 'convex/react'
import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import {
  EGGS,
  FOLK,
  STRANGER,
  findEgg,
  inNames,
  moodOf,
  wantsHelp,
} from '../../../../convex/lib/people'
import type { ThingId } from '../../../../convex/lib/people'
import { TOWNSPEOPLE } from '../../../../convex/lib/townspeople'
import { useLooksOut } from '../../outdoors/viewer'
import { PersonIcon } from '../../ui/icons'
import { useNow } from '../../use-now'
import type { Spot } from '../../world/spot'
import { HOME, LIVING_ROOM } from '../../outdoors/places'
import { makeMove, walker } from '../../world/walker'
import type { Feature, MapPin } from '../feature'
import { EGG_SPOTS, LARGE_EGGS } from './eggs'
import { bodyOf, theirTime } from './folk'
import type { Speech } from './folk'
import { DOOR_OPEN_MS, HER, HER_BLOCK, WINDOW, herDay } from './grandma'
import { capital } from '~/lib/format'

const Crowd = lazy(() => import('./crowd'))
const Doorway = lazy(() => import('./doorway'))
const Thing = lazy(() =>
  import('./things').then(({ Thing }) => ({ default: Thing })),
)
const Restyle = lazy(() =>
  import('./restyle').then(({ Restyle }) => ({ default: Restyle })),
)

const NOTE_MS = 6_000
const NOTICES_MS = 3_500
/** Metres from which she still sees into your window, being who she is. */
const SHARP_EYES = 30
/** Long enough to read it, whoever is talking. */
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
}
const itemOf = (thing: ThingId) => `people-${thing}`

type Said = Omit<Speech, 'id' | 'count'>

/** Shows something for a while, and then takes it away again. */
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
  const town = useQuery(
    api.people.town,
    game ? { householdId: game.house._id } : 'skip',
  )
  const talk = useMutation(api.people.talk)
  const takeFavour = useMutation(api.people.takeFavour)
  const handOver = useMutation(api.people.handOver)
  const leavePet = useMutation(api.people.leavePet)
  const fetchPet = useMutation(api.people.fetchPet)
  const findOne = useMutation(api.people.findOne)
  const ringHers = useMutation(api.people.ring)
  const now = useNow()
  const count = useRef(0)
  const [speech, setSpeech] = useFor<Speech>(({ says }) => readingTime(says))
  const [note, setNote] = useFor<string>(() => NOTE_MS)
  const [styling, setStyling] = useState<string | null>(null)

  // News from before you opened the game is in the diary.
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

  // Whoever looks out for a moment notices that somebody looks in.
  const looksOut = useLooksOut()
  const found = town?.eggs.includes('window')
  const notice = useRef<() => Promise<void>>(null)
  useEffect(() => {
    if (!looksOut || found !== false) return
    const timer = setTimeout(() => void notice.current?.(), NOTICES_MS)
    return () => clearTimeout(timer)
  }, [looksOut, found])

  const her = herDay(theirTime('grandma'), {
    minds: game?.petAt?.at === 'grandma',
    fetchedAt: (town?.fetchedAt ?? 0) / 1000,
  })
  const isHome = her.at === 'window' || her.at === 'home'
  const hersOpen = isHome && now - (town?.rangAt ?? 0) < DOOR_OPEN_MS
  // She does not wait for the end of a visit.
  const wasOpen = useRef(false)
  const onStairs = game?.place === 'stairs'
  useEffect(() => {
    if (wasOpen.current && her.at === 'way' && onStairs)
      setNote('“I have to go. Things are happening.”')
    wasOpen.current = hersOpen
  }, [hersOpen, her.at, onStairs, setNote])

  if (!game || !town) return null
  const { place, house, carrying, petAt, run } = game

  const nameOf = (id: string) =>
    town.changed[id]?.name ?? TOWNSPEOPLE.find((one) => one.id === id)!.name
  const lookOf = (id: string) => town.changed[id]?.look ?? FOLK[id].look

  /** Asks the server for an answer, and lets them say it. */
  const ask = async (id: string, question: () => Promise<Said>) => {
    let answer: Said | undefined
    const worked = await run(async () => {
      answer = await question()
    })
    if (worked && answer) setSpeech({ id, ...answer, count: ++count.current })
    // Her door stays open while you talk.
    if (worked && id === 'grandma' && place === 'stairs')
      void run(() => ringHers())
    return worked
  }

  const { favour } = town
  const errand =
    favour && Object.hasOwn(FOLK, favour) ? FOLK[favour].favour : null
  const hasIt = errand !== null && carrying === itemOf(errand.thing)

  const whereSheIs = {
    window: 'at her window',
    home: 'at home, so ring',
    way: 'somewhere on the stairs',
    out: 'out on the street',
  }[her.at]

  const whereabouts = (id: string) =>
    `${nameOf(id)}, ${id === 'grandma' ? whereSheIs : FOLK[id].where}`

  /** Picks up the thing, and says where it goes. */
  const take = (id: string) => {
    const { thing, name, to } = FOLK[id].favour
    game.carry(itemOf(thing))
    const back =
      errand && favour && favour !== id
        ? `${nameOf(favour)} takes the ${errand.name} back. `
        : ''
    setNote(
      `${back}Bring the ${name} to ${whereabouts(to)}. The map shows the way.`,
    )
  }

  /** Everything you can do with somebody, under their name. */
  const spotsFor = (
    id: string,
    at: { readonly x: number; readonly z: number; y: number; reach: number },
  ): Array<Spot> => {
    const known = town.known[id] ?? STRANGER
    const action = (what: string, label: string, act: () => void): Spot => ({
      id: `people-${id}-${what}`,
      group: `people-${id}`,
      name: nameOf(id),
      // Read when it is needed: they walk about.
      get x() {
        return at.x
      },
      get z() {
        return at.z
      },
      y: at.y,
      reach: at.reach,
      label,
      run: act,
    })
    const spots: Array<Spot> = []
    if (errand && hasIt && errand.to === id)
      spots.push(
        action('give', `Hand over the ${errand.name}`, async () => {
          if (await ask(id, () => handOver({ personId: id }))) game.carry(null)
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
      else if (petAt?.at === 'flat')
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
        makeMove('wave')
        void ask(id, () => talk({ personId: id, how: 'greet' }))
      }),
    )
    if (errand && favour === id && !hasIt)
      spots.push(action('again', `Take the ${errand.name}`, () => take(id)))
    else if (favour !== id && wantsHelp(known, now))
      spots.push(
        action('help', 'Do a favour', async () => {
          if (await ask(id, () => takeFavour({ personId: id }))) take(id)
        }),
      )
    const isFedUp = moodOf(known) === 'fedUp'
    spots.push(
      action('tease', isFedUp ? 'Insult (illegal)' : 'Tease', async () => {
        makeMove('laugh')
        const worked = await ask(id, () => talk({ personId: id, how: 'tease' }))
        if (worked && isFedUp)
          setNote('Insults are a crime in Germany. Somebody wrote yours down.')
      }),
      action('style', 'Change their look', () => {
        setStyling(id)
        game.open()
      }),
    )
    return spots
  }

  const look = (eggId: string) => async () => {
    if (!(await run(() => findOne({ eggId })))) return
    const found = new Set([...town.eggs, eggId]).size
    const text = inNames(findEgg(eggId)!.found, town.changed)
    setNote(
      found === EGGS.length
        ? `${text} That was the last one. You see everything. Grandma is worried about her job.`
        : `${text} ${found}\u00a0of\u00a0${EGGS.length}`,
    )
  }

  const { x: herX, z: herZ } = bodyOf('grandma')
  const seesYou =
    (her.at === 'window' && !hersOpen) ||
    (her.at === 'out' &&
      Math.hypot(herX - LIVING_ROOM.x, herZ - LIVING_ROOM.z) < SHARP_EYES)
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

  const spots: Array<Spot> = EGG_SPOTS.filter((egg) => egg.place === place).map(
    ({ id, x, z, y }) => ({
      id: `people-egg-${id}`,
      x,
      z,
      y,
      reach: place === 'town' ? 1.7 : 0.9,
      label: 'Look',
      run: look(id),
    }),
  )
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
      const isAway = !(her.at === 'out' || (her.at === 'window' && !hersOpen))
      if (id === 'grandma' && isAway) continue
      spots.push(
        ...(id === 'grandma' && her.at === 'window'
          ? spotsFor(id, { ...WINDOW.below, y: 0.45, reach: 2.2 })
          : spotsFor(id, {
              get x() {
                return bodyOf(id).x
              },
              get z() {
                return bodyOf(id).z
              },
              // At their feet, or it covers what their hands do.
              y: 0.3,
              reach: 2.1,
            })),
      )
    }

  /** Whoever you have to go to next. */
  const goal = errand && favour ? (hasIt ? errand.to : favour) : null
  const pins: Array<MapPin> = []
  if (goal && errand) {
    // Behind her curtains you only reach her from the landing.
    const { x, z } =
      goal === 'grandma' && her.at === 'home' ? HOME : bodyOf(goal)
    pins.push({
      id: 'people-favour',
      name: nameOf(goal),
      detail: hasIt ? `Gets the ${errand.name}` : `Has the ${errand.name}`,
      Icon: PersonIcon,
      x,
      z,
      strong: true,
    })
  }

  return {
    spots,
    pins,
    scenes: {
      town: (
        <Crowd
          looks={Object.fromEntries(
            Object.keys(FOLK).map((id) => [id, lookOf(id)]),
          )}
          speech={speech}
          her={her}
          atDoor={hersOpen}
        />
      ),
      stairs: (
        <Doorway
          look={lookOf('grandma')}
          name={nameOf('grandma')}
          isOpen={hersOpen}
          isHome={isHome}
          speech={speech?.id === 'grandma' ? speech : null}
          pet={petAt?.at === 'grandma' ? house.look : null}
        />
      ),
    },
    blocks: {
      // Not on top of somebody who stood right in front of the door.
      stairs:
        hersOpen && Math.hypot(walker.x - HER.x, walker.z - HER.z) > 0.7
          ? [HER_BLOCK]
          : [],
      town: LARGE_EGGS,
    },
    inHand:
      errand && hasIt
        ? {
            name: capital(errand.name),
            hint: `Bring it to ${whereabouts(errand.to)}.`,
          }
        : null,
    notice: note,
    sheet:
      game.isOpen && styling ? (
        <Suspense>
          <Restyle
            key={styling}
            id={styling}
            name={nameOf(styling)}
            look={lookOf(styling)}
            isChanged={Object.hasOwn(town.changed, styling)}
            onClose={game.close}
          />
        </Suspense>
      ) : null,
  }
}

/** The townspeople, and grandma, who has a day of her own. */
export const people: Feature = {
  use: usePeople,
  items: Object.fromEntries(
    (Object.keys(WIDTHS) as Array<ThingId>).map((id) => [
      itemOf(id),
      {
        putBack: 'Give it back',
        width: WIDTHS[id],
        Body: () => <Thing id={id} />,
      },
    ]),
  ),
}
