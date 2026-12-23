import { useMutation, useQuery } from 'convex/react'
import { lazy, useEffect, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import {
  COLD,
  STALE,
  airAt,
  dialOf,
  windowOf,
} from '../../../../convex/lib/air'
import type { WindowIs } from '../../../../convex/lib/air'
import { useNow } from '../../use-now'
import { seatAt } from '../../world/seats'
import type { Spot } from '../../world/spot'
import type { Additions, FeatureGame } from '../feature'
import { useNews } from '../use-news'
import {
  CHAIR,
  CHAIR_SEATS,
  blocksOf,
  chairOf,
  holdAt,
  seatGroup,
} from './places'
import { click } from './sound'
import { Thermostat } from './thermostat'

const Scene = lazy(() => import('./scene'))
const Cold = lazy(() => import('./breath'))

/** Nobody sits down on it, or pushes it again, before it stands. */
const MOVES_MS = 2_300
/** The knob is turned past other numbers first. Only the last one counts. */
const SETTLES_MS = 500

const TURNS: ReadonlyArray<{ to: WindowIs; label: string }> = [
  { to: 'open', label: 'Open it wide' },
  { to: 'tilted', label: 'Tilt it' },
  { to: 'closed', label: 'Close it' },
]

export function useAir(game: FeatureGame | null): Additions | null {
  const now = useNow()
  const stored = useQuery(
    api.air.current,
    game ? { householdId: game.house._id } : 'skip',
  )
  const moveChair = useMutation(api.air.moveChair)
  const turnWindow = useMutation(api.air.turnWindow)
  const turnHeating = useMutation(api.air.turnHeating)
  /** The number you turned it to, until the server has it. */
  const [turned, setTurned] = useState<number | null>(null)
  const latest = useRef(game)
  latest.current = game
  useEffect(() => {
    if (turned === null) return
    const timer = setTimeout(async () => {
      await latest.current?.run(() => turnHeating({ dial: turned }))
      setTurned((now) => (now === turned ? null : now))
    }, SETTLES_MS)
    return () => clearTimeout(timer)
  }, [turned, turnHeating])
  const news = useNews(stored && (stored.said ?? null))

  const air = stored ?? {}
  const chair = chairOf(air)
  const window = windowOf(air)
  const dial = turned ?? dialOf(air)
  const { degrees, fresh } = airAt(air, now)
  const cold = degrees < COLD && game !== null
  const partnerAt = game?.partner?.spot
  const partner = partnerAt?.place === 'flat' ? partnerAt : null

  const scene = (
    <Scene
      window={window}
      dial={dial}
      steam={Math.min(1, Math.max(0, (STALE - fresh) / (STALE / 2)))}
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
  // The flat has a window and an armchair before anybody lives there.
  const room = {
    scenes: { flat: scene },
    blocks: { flat: blocksOf(chair, window) },
  }
  if (!game || !stored) return room

  const { place, seat, run, carrying } = game
  const free = place === 'flat' && game.doing.state === 'free'
  const group = seatGroup(chair)
  const sitting = seat && CHAIR_SEATS.includes(seat) ? seat : null
  const taken =
    partner !== null && seatAt(CHAIR_SEATS, 'flat', partner)?.id === group
  const settled = now - (air.moved?.at ?? 0) > MOVES_MS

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
        run: () => void run(() => moveChair({ aside: chair === 'front' })),
      })
  }
  if (free && !seat) {
    for (const { to, label } of TURNS)
      if (to !== window)
        spots.push({
          // Beside the armchair, while that stands in front of it.
          x: chair === 'front' ? -5.9 : -6.2,
          z: chair === 'front' ? 0.45 : 1.1,
          y: 2.1,
          group: 'air-window',
          name: 'Window',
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
    // You know what you did yourself.
    notice: news && news.by !== game.me._id ? news.text : null,
  }
}
