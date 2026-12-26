import { useMutation } from 'convex/react'
import { ConvexError } from 'convex/values'
import { lazy, useEffect, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import {
  BREATH_SHOWS_BELOW,
  GLASS_STEAMS_UP_BELOW,
  airAt,
  dialOf,
  windowOf,
} from '../../../../convex/lib/air'
import type { WindowIs } from '../../../../convex/lib/air'
import { useNow } from '../../use-now'
import { ARMCHAIR } from '../../world/levels'
import { seatAt } from '../../world/seats'
import type { Spot } from '../../world/spot'
import { makeMove, standAt } from '../../world/walker'
import type { Additions, FeatureGame } from '../feature'
import { covers } from '../toes/stub'
import { useNews } from '../use-news'
import {
  CHAIR,
  CHAIR_SEATS,
  blocksOf,
  chairOf,
  holdAt,
  isAtWindow,
  lookoutAt,
  seatGroup,
} from './places'
import { Lookout } from './lookout'
import { click } from './sound'
import { Thermostat } from './thermostat'
import { useHome } from '../../use-home'

const Scene = lazy(() => import('./scene'))
const Facade = lazy(() => import('./facade'))
const Cold = lazy(() => import('./breath'))

const CHAIR_MOVES_MS = 2_300
const DIAL_SETTLES_MS = 500

const TURNS: ReadonlyArray<{ to: WindowIs; label: string }> = [
  { to: 'open', label: 'Open it wide' },
  { to: 'tilted', label: 'Tilt it' },
  { to: 'closed', label: 'Close it' },
]

export function useAir(game: FeatureGame | null): Additions | null {
  const now = useNow()
  const stored = useHome('air', game ? { householdId: game.house._id } : 'skip')
  const moveChair = useMutation(api.air.moveChair)
  const turnWindow = useMutation(api.air.turnWindow)
  const turnHeating = useMutation(api.air.turnHeating)
  const [turned, setTurned] = useState<number | null>(null)
  const [looking, setLooking] = useState(false)
  const mayLook = game?.place === 'flat' && game.doing.state === 'free'
  useEffect(() => {
    if (!mayLook) setLooking(false)
  }, [mayLook])
  const looksOut = looking && mayLook
  const latest = useRef(game)
  latest.current = game
  useEffect(() => {
    if (turned === null) return
    const timer = setTimeout(async () => {
      await latest.current?.run(() => turnHeating({ dial: turned }))
      setTurned((now) => (now === turned ? null : now))
    }, DIAL_SETTLES_MS)
    return () => clearTimeout(timer)
  }, [turned, turnHeating])
  const news = useNews(stored && (stored.said ?? null))

  const air = stored ?? {}
  const chair = chairOf(air)
  const window = windowOf(air)
  const dial = turned ?? dialOf(air)
  const { degrees, fresh } = airAt(air, now)
  const cold = degrees < BREATH_SHOWS_BELOW && game !== null
  const partnerAt = game?.partner?.spot
  const partner = partnerAt?.place === 'flat' ? partnerAt : null

  const steam = Math.min(
    1,
    Math.max(0, (GLASS_STEAMS_UP_BELOW - fresh) / (GLASS_STEAMS_UP_BELOW / 2)),
  )
  const scene = (
    <Scene
      window={window}
      dial={dial}
      steam={steam}
      chair={chair}
      mine={game !== null && air.moved?.by === game.me._id}
    >
      {cold && (
        <Cold
          you={game?.doing.state === 'free' ? game.me.look : null}
          partner={
            partner && game?.partner?.doing.state === 'free'
              ? { look: game.partner.look, spot: partner }
              : null
          }
        />
      )}
    </Scene>
  )
  const room = {
    scenes: {
      flat: scene,
      town: (
        <Facade
          window={window}
          steam={steam}
          looksOut={looksOut}
          lit={partner !== null}
          someone={
            partner && game?.partner && isAtWindow(partner)
              ? { look: game.partner.look, gesture: partner.gesture }
              : null
          }
        />
      ),
    },
    blocks: { flat: blocksOf(chair, window) },
  }
  if (!game || !stored) return room

  const { place, seat, run, carrying } = game
  const free = place === 'flat' && game.doing.state === 'free'
  const group = seatGroup(chair)
  const sitting = seat && CHAIR_SEATS.includes(seat) ? seat : null
  const taken =
    partner !== null && seatAt(CHAIR_SEATS, 'flat', partner)?.id === group
  const settled = now - (air.moved?.at ?? 0) > CHAIR_MOVES_MS

  const spots: Array<Spot> = []
  if (place === 'flat' && sitting)
    spots.push({
      id: 'up-armchair',
      group: 'armchair',
      x: sitting.x,
      z: sitting.z,
      y: 1.75,
      label: 'Get up',
      run: game.getUp,
    })
  if (free && !seat && !taken && settled) {
    const goesTo = chair === 'front' ? 'aside' : 'front'
    const at = {
      ...holdAt(CHAIR[chair]),
      y: 1.75,
      group: 'armchair',
      name: 'Armchair',
    }
    spots.push({ ...at, id: 'sit', label: 'Sit', run: () => game.sit(group) })
    if (!carrying)
      spots.push({
        ...at,
        id: 'push',
        label:
          chair === 'front'
            ? 'Push it out of the way'
            : 'Push it back to the window',
        run: () =>
          void run(async () => {
            if (partner && covers(ARMCHAIR[goesTo], partner.x, partner.z))
              throw new ConvexError(`${game.partner?.name} is in the way.`)
            await moveChair({ aside: goesTo === 'aside' })
          }),
      })
  }
  if (free && !seat) {
    const { x, z } = lookoutAt(chair)
    const at = { x, z, y: 2.1, group: 'air-window', name: 'Window' }
    spots.push({
      ...at,
      id: 'look-out',
      label: 'Look out',
      run: () => {
        standAt(lookoutAt(chair))
        setLooking(true)
      },
    })
    for (const { to, label } of TURNS)
      if (to !== window)
        spots.push({
          ...at,
          id: `window-${to}`,
          label,
          run: () => void run(() => turnWindow({ to })),
        })
    spots.push({
      id: 'heating',
      x: -6.45,
      z: 1.98,
      y: 1.1,
      reach: 0.95,
      label: 'Heating',
      run: game.open,
    })
  }

  return {
    ...room,
    spots,
    sheet: game.isOpen ? (
      <Thermostat
        dial={dial}
        air={{ degrees, fresh }}
        onTurn={(to) => {
          setTurned(to)
          click()
        }}
        onClose={game.close}
      />
    ) : null,
    lookout: looksOut ? (
      <Lookout
        window={window}
        onWave={() => makeMove('wave')}
        onTurn={
          chair === 'aside'
            ? () =>
                void run(() =>
                  turnWindow({ to: window === 'open' ? 'closed' : 'open' }),
                )
            : null
        }
        onClose={() => setLooking(false)}
      />
    ) : null,
    notice: news && news.by !== game.me._id ? news.text : null,
  }
}
