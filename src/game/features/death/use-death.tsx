import { useMutation } from 'convex/react'
import { lazy, useEffect, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import { isHere } from '../../../../convex/lib/arrivals'
import { isFull } from '../../../../convex/lib/bowl'
import { COIN, COIN_MONEY } from '../../../../convex/lib/death'
import { MAX_HEALTH } from '../../../../convex/lib/health'
import { defaultLook } from '../../../../convex/lib/look'
import { BowlIcon, HeartIcon } from '../../ui/icons'
import { serverNow } from '../../clock'
import { useNow } from '../../use-now'
import { inHall } from '../../world/levels'
import type { Spot } from '../../world/spot'
import type { Additions, FeatureGame } from '../feature'
import { isAtIt } from '../kitchen/view'
import { SIGNAL } from './railway'
import { Afterlife, HealthSheet, SaladSheet } from './sheets'
import { formatMoney } from '~/lib/format'
import { useHome } from '../../use-home'
import { BOWL, useBowl } from './use-bowl'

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

/** The heart is red, and so is an urgent button. */
const PaleHeart = ({ className = '' }: { className?: string }) => (
  <HeartIcon className={`${className} fill-current`} />
)

export function useDeath(game: FeatureGame | null): Additions | null {
  const now = useNow()
  const home = game ? { householdId: game.house._id } : 'skip'
  const state = useHome('death', home)
  const times = useHome('players', home)
  const eatSalad = useMutation(api.death.eatSalad)
  const binSalad = useMutation(api.death.binSalad)
  const takeCoin = useMutation(api.death.takeCoin)
  const meetTrain = useMutation(api.death.meetTrain)
  const getUp = useMutation(api.death.getUp)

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
    if (!game.me.shift) game.go('flat', inHall(game.outfit), 'silently')
  }, [dead])
  const wasDead = useRef(false)
  useEffect(() => {
    if (wasDead.current && !dead) latest.current?.close()
    wasDead.current = dead
  }, [dead])

  const sleepless = state?.warned?.sleepless
  const warnedAt = sleepless?.at
  useEffect(() => {
    if (!sleepless || serverNow() - sleepless.at > NEWS_MS) return
    setSaid(SLEEPLESS[sleepless.stage - 1] ?? null)
    // One line for each warning, however often the rest changes.
  }, [warnedAt])

  /** Nobody puts out salad or a coin on the first evenings. */
  const tempts = game !== null && isHere(game.house.arrived, 'death')
  const bowl = useBowl(game) ?? 'dirty'
  const stage = isFull(bowl) ? bowl : null
  const emptied = view === 'salad' && isOpen && !stage && !dead
  // Somebody has given it back already.
  const isGone = game?.carrying === BOWL && bowl !== 'clean'
  useEffect(() => {
    if (isGone) latest.current?.carry(null)
  }, [isGone])
  useEffect(() => {
    // Their partner was faster, so the next bowl does not open by itself.
    if (emptied) latest.current?.close()
  }, [emptied])

  if (!game || !state) return null
  const { house, place, run } = game
  const us = game.partner ? 'you both' : 'you'
  const free = !dead && game.doing.state === 'free'
  const health = times?.find(({ _id }) => _id === me)?.health ?? MAX_HEALTH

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
      if (result === 'coin')
        setSaid(`You found ${formatMoney(COIN_MONEY)}. Worth it.`)
      if (result === 'warned')
        setSaid(
          `The rails are singing. Get off them, or the train takes ${us}.`,
        )
    })
  }

  const hit = async () => {
    // Not through `run`: a train does not wait for something else to finish.
    const result = await meetTrain().catch(() => null)
    if (result === 'jumped')
      setSaid(`You jumped, just in time. The next train takes ${us}.`)
  }

  const spots: Array<Spot> = []
  const partnerHasBowl = game.partner?.spot?.carrying === BOWL
  const bowlIsHere = bowl !== 'away' && !partnerHasBowl
  if (place === 'flat' && free && bowlIsHere && !game.carrying && !game.seat)
    spots.push({
      id: 'salad',
      x: 1.7,
      z: -4,
      y: 1.75,
      ...(stage
        ? {
            label: 'Potato salad',
            run: () => {
              setView('salad')
              game.open()
            },
          }
        : bowl === 'clean'
          ? { label: 'Take Grandma’s bowl', run: () => game.carry(BOWL) }
          : {
              label: 'Grandma’s bowl',
              run: () =>
                setSaid(
                  'It is empty. Wash it up at the sink, then bring it back to her.',
                ),
            }),
    })
  const coin = tempts && state.coinAt <= now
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
      town: <Railway coin={coin} onHit={free ? () => void hit() : null} />,
      flat: bowlIsHere && game.carrying !== BOWL && (
        <Counter
          bowl={bowl}
          isInSink={() =>
            bowl === 'dirty' && isAtIt('scrub', place === 'flat', game.partner)
          }
        />
      ),
    },
    blocks: { town: [{ ...SIGNAL, w: 0.2, d: 0.2 }] },
    icon:
      free && health <= WEAK
        ? {
            label: 'Get better',
            detail: `Your health is at ${health}%.`,
            Icon: health <= VERY_WEAK ? PaleHeart : HeartIcon,
            urgent: health <= VERY_WEAK,
            run: () => {
              setView('health')
              game.open()
            },
          }
        : free && bowl === 'clean' && !partnerHasBowl
          ? {
              leads: game.carrying === BOWL,
              label: 'Bring Grandma’s bowl back',
              detail:
                game.carrying === BOWL
                  ? 'She lives across the landing.'
                  : 'It is clean, on the kitchen counter.',
              Icon: BowlIcon,
            }
          : null,
    notice: said,
    sheet:
      dead || unseen ? (
        afterlife()
      ) : !isOpen || !free ? null : view === 'salad' ? (
        stage && (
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
