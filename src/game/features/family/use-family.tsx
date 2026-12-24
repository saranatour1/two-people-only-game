import { useMutation } from 'convex/react'
import { lazy, useEffect } from 'react'
import { api } from '../../../../convex/_generated/api'
import {
  REGISTRY,
  REGISTRY_FEE,
  VOW_WAITS_MS,
} from '../../../../convex/lib/family'
import { closedNow, opensAgain } from '../../../../convex/lib/hours'
import { RingsIcon } from '../../ui/icons'
import { useNow } from '../../use-now'
import { beside } from '../../world/levels'
import type { Spot } from '../../world/spot'
import { makeMove, walker } from '../../world/walker'
import type { Additions, FeatureGame } from '../feature'
import { useNews } from '../use-news'
import { BLOCKS, REGISTRY_FRONT } from './places'
import { weddingBells } from './sound'
import { formatMoney } from '~/lib/format'
import { useHome } from '../../use-home'
import { onDemand } from '../../ui/on-demand'

const FamilySheet = onDemand(async () => (await import('./sheets')).FamilySheet)

const HomeScene = lazy(() => import('./home-scene'))
const TownScene = lazy(() => import('./town-scene'))

const day = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium' })

const DOOR_REACH = 3
const isAtDoor = () =>
  Math.hypot(walker.x - REGISTRY.x, walker.z - REGISTRY.z) < DOOR_REACH

export function useFamily(game: FeatureGame | null): Additions | null {
  const family = useHome(
    'family',
    game ? { householdId: game.house._id } : 'skip',
  )
  const sayYes = useMutation(api.family.sayYes)
  const now = useNow()
  const news = useNews(
    family === undefined ? undefined : (family?.news ?? null),
  )

  const wedding = news?.wedding ? news.at : null
  useEffect(() => {
    if (!wedding) return
    weddingBells()
    makeMove('cheer')
  }, [wedding])

  if (!game || !family) return null
  const { run, place, doing, partner } = game
  const { ask, engaged, vow, married } = family
  const free = doing.state === 'free'
  const closed = closedNow('office', now)
  const me = game.me._id
  const theirName = partner?.name ?? 'Your partner'

  const spots: Array<Spot> = []
  const openVow = vow && now - vow.at < VOW_WAITS_MS ? vow : null
  const goThere = () => {
    game.close()
    game.go(
      'town',
      beside({ ...REGISTRY, turn: REGISTRY_FRONT.turn - Math.PI }, game.outfit),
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
        closed ??
        (openVow?.by === me
          ? `Waiting for ${theirName}`
          : `Say “I do”, ${formatMoney(REGISTRY_FEE)}`),
      off: closed !== null,
      run: () => !closed && void run(() => sayYes()),
    })

  const theirAsk = ask && ask.by !== me ? ask : null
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
        group: 'together',
        run: game.open,
      },
    ],
    pins: engaged
      ? [
          {
            id: 'family-registry',
            name: 'Registry office',
            opens: opensAgain('office', now),
            Icon: RingsIcon,
            x: REGISTRY_FRONT.x,
            z: REGISTRY_FRONT.z,
            strong: true,
            run: goThere,
          },
        ]
      : [],
    icon: theirAsk
      ? {
          label: `Answer ${theirName}`,
          detail: 'They have a question for you.',
          Icon: RingsIcon,
          leads: true,
          run: game.open,
        }
      : null,
    scenes: {
      flat: (
        <HomeScene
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
    blocks: { town: BLOCKS },
    sheet: game.isOpen && (
      <FamilySheet game={game} family={family} onGo={goThere} />
    ),
  }
}
