import { useMutation, useQuery } from 'convex/react'
import { lazy, useEffect, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import { COIN, COIN_MONEY, saladStage } from '../../../../convex/lib/death'
import { MAX_HEALTH } from '../../../../convex/lib/health'
import { defaultLook } from '../../../../convex/lib/look'
import { HeartIcon } from '../../ui/icons'
import { useNow } from '../../use-now'
import { inHall } from '../../world/levels'
import type { Spot } from '../../world/spot'
import type { Additions, FeatureGame } from '../feature'
import { Afterlife, HealthSheet, SaladSheet } from './sheets'
import { formatMoney } from '~/lib/format'

const Railway = lazy(() => import('./town'))
const Counter = lazy(() => import('./flat'))

const NOTICE_MS = 7_000
/** Long enough to reach the ground and come up again. */
const BEND_MS = 900
/** A warning older than this is no news. */
const NEWS_MS = 60_000
const WEAK = 50
const VERY_WEAK = 30
const SLEEPLESS = [
  'The lamp said good night to you. Go to bed.',
  'You walked into a door and said sorry to it. Go to bed, or this ends badly.',
]

export function useDeath(game: FeatureGame | null): Additions | null {
  const browserNow = useNow()
  const home = game ? { householdId: game.house._id } : 'skip'
  const state = useQuery(api.death.current, home)
  const times = useQuery(api.players.current, home)
  const askClock = useMutation(api.death.clock)
  const eatSalad = useMutation(api.death.eatSalad)
  const binSalad = useMutation(api.death.binSalad)
  const takeCoin = useMutation(api.death.takeCoin)
  const getUp = useMutation(api.death.getUp)

  // Trains and hospitals go by the server's clock, not by this computer's.
  const [ahead, setAhead] = useState(0)
  const homeId = game?.house._id
  useEffect(() => {
    if (!homeId) return
    let gone = false
    const asked = Date.now()
    askClock().then(
      (time) => {
        if (!gone) setAhead(time - (asked + Date.now()) / 2)
      },
      // Then this computer's clock has to do.
      () => {},
    )
    return () => {
      gone = true
    }
  }, [homeId, askClock])
  const now = browserNow + ahead
  const clock = useRef(() => Date.now())
  clock.current = () => Date.now() + ahead

  const [said, setSaid] = useState<string | null>(null)
  useEffect(() => {
    if (!said) return
    const timer = setTimeout(() => setSaid(null), NOTICE_MS)
    return () => clearTimeout(timer)
  }, [said])
  const [view, setView] = useState<'salad' | 'health'>('health')

  const latest = useRef(game)
  latest.current = game
  const me = game?.me._id
  const last =
    state?.last && me && state.last.who.includes(me) ? state.last : null
  // The server says when it is over, whatever time this browser thinks it is.
  const waiting = last !== null && last.bill === undefined
  const dead = waiting || game?.doing.state === 'dead'
  const isOpen = game?.isOpen ?? false
  useEffect(() => {
    const game = latest.current
    if (!dead || !game) return
    // Closes whatever else was open.
    game.open()
    game.carry(null)
    // A partner at work finishes their shift, and is there again afterwards.
    if (!game.me.shift) game.go('flat', inHall(game.outfit))
  }, [dead])
  const wasDead = useRef(false)
  useEffect(() => {
    if (wasDead.current && !dead) latest.current?.close()
    wasDead.current = dead
  }, [dead])

  const sleepless = state?.warned?.sleepless
  const warnedAt = sleepless?.at
  useEffect(() => {
    if (!sleepless || clock.current() - sleepless.at > NEWS_MS) return
    setSaid(SLEEPLESS[sleepless.stage - 1] ?? null)
    // One line for each warning, however often the rest changes.
  }, [warnedAt])

  if (!game || !state) return null
  const { house, place, run } = game
  const free = !dead && game.doing.state === 'free'
  const health = times?.find(({ _id }) => _id === me)?.health ?? MAX_HEALTH
  const stage = saladStage(state.saladAt, now)

  const eat = async () => {
    await run(async () => {
      const result = await eatSalad()
      if (result === 'warned' || result === 'dead') return
      game.close()
      setSaid(
        result === 'good'
          ? 'That was very good. Grandma knows how.'
          : 'You will not talk about the last ten minutes.',
      )
    })
  }
  const reach = async () => {
    game.pose('bend')
    setTimeout(() => latest.current?.pose(null), BEND_MS)
    await run(async () => {
      const result = await takeCoin()
      if (result === 'coin') setSaid(formatMoney(COIN_MONEY))
      if (result === 'warned')
        setSaid('The rails are singing. Red means red. Next time it hits you.')
    })
  }

  const spots: Array<Spot> = []
  if (
    place === 'flat' &&
    free &&
    stage !== 'none' &&
    !game.carrying &&
    !game.seat
  )
    spots.push({
      id: 'salad',
      x: 1.7,
      z: -4,
      y: 1.35,
      label: 'Potato salad',
      run: () => {
        setView('salad')
        game.open()
      },
    })
  const coin = state.coinAt <= now
  if (place === 'town' && free && coin)
    spots.push({
      id: 'coin',
      ...COIN,
      y: 1.7,
      reach: 1.8,
      label: 'Take the coin',
      run: () => void reach(),
    })

  const afterlife = () => {
    const actor = (id: string | undefined, seat: 0 | 1) => {
      const player = house.players.find(({ _id }) => _id === id)
      return (
        player && {
          name: player.name,
          look: player.look ?? defaultLook(seat),
        }
      )
    }
    const mine = actor(me, game.outfit) ?? {
      name: 'You',
      look: defaultLook(game.outfit),
    }
    const other = last?.who.find((id) => id !== me)
    const theirs = actor(other, game.outfit ? 0 : 1) ?? null
    // Whoever caused it may have moved out since.
    const byMe = !last || last.by === me || !theirs
    return (
      <Afterlife
        key={last?.id ?? 'elsewhere'}
        cause={last?.cause ?? null}
        them={byMe ? mine : theirs}
        you={byMe ? theirs : mine}
        pet={{
          name: house.petName,
          look: house.look,
          atGrandmas: game.petAt?.at === 'grandma',
        }}
        deaths={state.deaths}
        msLeft={
          dead
            ? Math.max(0, (last?.until ?? game.doing.until ?? now) - now)
            : null
        }
        bill={last?.bill ?? 0}
        onUp={() => {
          if (last) void run(() => getUp({ id: last.id }))
        }}
      />
    )
  }
  const unseen = free && last !== null && me && !last.seen.includes(me)

  return {
    spots,
    scenes: {
      town: <Railway coin={coin} clock={clock.current} />,
      flat: <Counter stage={stage} />,
    },
    icon:
      free && health <= WEAK
        ? {
            label: `Health ${health}%`,
            Icon: HeartIcon,
            urgent: health <= VERY_WEAK,
            run: () => {
              setView('health')
              game.open()
            },
          }
        : null,
    notice: said,
    sheet:
      dead || unseen ? (
        afterlife()
      ) : !isOpen || !free ? null : view === 'salad' ? (
        stage !== 'none' && (
          <SaladSheet
            stage={stage}
            health={health}
            warned={(state.warned?.salad ?? 0) >= state.saladAt}
            onEat={() => void eat()}
            onBin={async () => {
              if (await run(() => binSalad())) game.close()
            }}
            onClose={game.close}
          />
        )
      ) : (
        <HealthSheet health={health} onClose={game.close} />
      ),
  }
}
