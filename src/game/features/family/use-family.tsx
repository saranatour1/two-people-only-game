import { useMutation, useQuery } from 'convex/react'
import { lazy, useEffect, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import {
  CHILD_COLORS,
  REGISTRY,
  REGISTRY_FEE,
  SANDWICH,
  SULKS,
  VOW_MS,
  ageOf,
  joyNow,
} from '../../../../convex/lib/family'
import type { Wish } from '../../../../convex/lib/family'
import { ChildIcon, RingsIcon } from '../../ui/icons'
import { useNow } from '../../use-now'
import type { Block } from '../../world/levels'
import { beside } from '../../world/levels'
import type { Spot } from '../../world/spot'
import { makeMove, walker } from '../../world/walker'
import type { Additions, FeatureGame } from '../feature'
import type { Speech } from '../people/folk'
import { useNews } from '../use-news'
import { BED, childSpot } from './child-life'
import { OFFICE } from './places'
import { FamilySheet } from './sheets'
import { weddingBells } from './sound'
import { formatMoney } from '~/lib/format'

const HomeScene = lazy(() => import('./home-scene'))
const TownScene = lazy(() => import('./town-scene'))

const NOTHING: ReadonlyArray<Block> = []
const day = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium' })
const readingTime = (text: string) => 2_400 + text.length * 55

const DOOR_REACH = 3
const isAtDoor = () =>
  Math.hypot(walker.x - REGISTRY.x, walker.z - REGISTRY.z) < DOOR_REACH

const THINGS_TO_DO: ReadonlyArray<{ what: Wish; label: string }> = [
  { what: 'eat', label: `Make a sandwich, ${formatMoney(SANDWICH)}` },
  { what: 'play', label: 'Play' },
  { what: 'story', label: 'Tell a story' },
  { what: 'help', label: 'Help' },
]

export function useFamily(game: FeatureGame | null): Additions | null {
  const family = useQuery(
    api.family.current,
    game ? { householdId: game.house._id } : 'skip',
  )
  const listen = useMutation(api.family.listen)
  const tend = useMutation(api.family.tend)
  const sayYes = useMutation(api.family.sayYes)
  const now = useNow()
  const news = useNews(
    family === undefined ? undefined : (family?.news ?? null),
  )
  const [speech, setSpeech] = useState<Speech | null>(null)
  const count = useRef(0)
  useEffect(() => {
    if (!speech) return
    const timer = setTimeout(() => setSpeech(null), readingTime(speech.says))
    return () => clearTimeout(timer)
  }, [speech])

  const wedding = news?.wedding ? news.at : null
  useEffect(() => {
    if (!wedding) return
    weddingBells()
    makeMove('cheer')
  }, [wedding])

  if (!game || !family) return null
  const { run, place, doing, partner } = game
  const { child, ask, engaged, vow, married, coming } = family
  const free = doing.state === 'free'
  const me = game.me._id
  const theirName = partner?.name ?? 'Your partner'

  const spots: Array<Spot> = []
  const wants = Boolean(child && child.wishFrom <= now)

  if (child && place === 'flat' && free) {
    const say = (move: () => Promise<{ says: string; liked: boolean }>) =>
      void run(async () => {
        const { says, liked } = await move()
        setSpeech({
          id: 'child',
          says,
          liked,
          feels: liked ? 'glad' : 'fine',
          count: ++count.current,
        })
      })
    const add = (id: string, label: string, act: () => void) =>
      spots.push({
        id: `family-${id}`,
        group: 'family-child',
        name: child.name,
        // Offered together with whatever it stands beside.
        first: true,
        // Read when it is needed: it walks about.
        get x() {
          return childSpot.x
        },
        get z() {
          return childSpot.z
        },
        // At its feet, because it talks above its head.
        y: 0.15,
        label,
        run: act,
      })
    add('listen', wants ? 'Ask what it is' : `Talk to ${child.name}`, () =>
      say(async () => ({ says: await listen(), liked: false })),
    )
    if (wants)
      for (const { what, label } of THINGS_TO_DO)
        add(what, label, () => say(() => tend({ what })))
  }

  const openVow = vow && now - vow.at < VOW_MS ? vow : null
  const goThere = () => {
    game.close()
    game.go(
      'town',
      beside({ ...REGISTRY, turn: OFFICE.turn - Math.PI }, game.outfit),
    )
  }
  if (engaged && place === 'town' && free)
    spots.push({
      id: 'family-vow',
      // Right in front of you, or a hug would be closer. That comes after.
      get x() {
        return isAtDoor() ? walker.x : REGISTRY.x
      },
      get z() {
        return isAtDoor() ? walker.z - 0.1 : REGISTRY.z
      },
      y: 2.3,
      reach: DOOR_REACH,
      label:
        openVow?.by === me
          ? `Waiting for ${theirName}`
          : `Say “I do”, ${formatMoney(REGISTRY_FEE)}`,
      run: () => void run(() => sayYes()),
    })

  const theirAsk = ask && ask.by !== me ? ask : null
  const color =
    CHILD_COLORS.find(({ id }) => id === child?.color)?.color ?? '#7cc7a2'
  const notice =
    news?.text ??
    (openVow
      ? openVow.by === me
        ? `You said “I do”. ${theirName} has one minute.`
        : `${theirName} said “I do” at the registry office. Your turn.`
      : null)
  return {
    notice,
    spots,
    apps: [
      {
        id: 'family',
        label: 'Family',
        Icon: RingsIcon,
        on: 'phone',
        run: game.open,
      },
    ],
    pins: engaged
      ? [
          {
            id: 'family-registry',
            name: 'Standesamt',
            detail: 'Registry office',
            x: OFFICE.x,
            z: OFFICE.z,
            strong: true,
            run: goThere,
          },
        ]
      : [],
    icon: theirAsk
      ? {
          label: `${theirName} has a question`,
          Icon: RingsIcon,
          run: game.open,
        }
      : wants
        ? {
            label: `${child!.name} wants something`,
            Icon: ChildIcon,
            run: game.open,
          }
        : null,
    blocks: { flat: child || coming ? [BED] : [] },
    scenes: {
      flat: (
        <HomeScene
          child={
            child && {
              name: child.name,
              color,
              age: ageOf(child.since, now),
              sulks: joyNow(child, now) <= SULKS,
              wants,
            }
          }
          hasBed={Boolean(child ?? coming)}
          speech={speech}
          others={NOTHING}
          certificate={
            married && {
              names: game.house.players.map(({ name }) => name).join(' & '),
              on: day.format(married.at),
            }
          }
        />
      ),
      town: <TownScene wedding={wedding !== null} />,
    },
    sheet: game.isOpen && (
      <FamilySheet game={game} family={family} now={now} onGo={goThere} />
    ),
  }
}
