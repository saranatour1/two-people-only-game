import { useMutation } from 'convex/react'
import { lazy, useEffect, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import { isHere } from '../../../../convex/lib/arrivals'
import { isFull } from '../../../../convex/lib/bowl'
import {
  COIN,
  COIN_MONEY,
  LOOKS_ILL_BELOW,
  canNurse,
} from '../../../../convex/lib/death'
import { isGone } from '../../../../convex/lib/doing'
import { MAX_HEALTH } from '../../../../convex/lib/health'
import { defaultLook } from '../../../../convex/lib/look'
import { BowlIcon, HeartIcon } from '../../ui/icons'
import { serverNow } from '../../clock'
import { useNow } from '../../use-now'
import { inHall } from '../../world/levels'
import type { Spot } from '../../world/spot'
import { canStand, mover, walker } from '../../world/walker'
import type { Additions, FeatureGame } from '../feature'
import { isAtIt } from '../kitchen/view'
import { Emergency } from './emergency'
import { LANDS_S, roomToFall } from './fall'
import { setPatient } from './ill'
import { SIGNAL_POST } from './railway'
import { siren, thud } from './sound'
import { Afterlife, HealthSheet, SaladSheet } from './sheets'
import type { Sinking } from '../../../../convex/lib/death'
import { formatMoney } from '~/lib/format'
import { useHome } from '../../use-home'
import { BOWL, useBowl } from './use-bowl'

const Railway = lazy(() => import('./town'))
const Counter = lazy(() => import('./flat'))

const NOTICE_MS = 7_000
const NURSE_MS = 2_500
/** Long enough to reach the ground and come up again. */
const BENDS_DOWN_MS = 900
/** A warning older than this is no news. */
const STILL_NEWS_MS = 60_000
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
  const callHelp = useMutation(api.death.callHelp)
  const nurse = useMutation(api.death.nurse)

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
  const dead = waiting || (game !== null && isGone(game.doing.state))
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

  // How ill both of you look. See ill.ts.
  const partnerId = game?.partner?.id
  const healthOf = (id: string | undefined) =>
    times?.find(({ _id }) => _id === id)?.health ?? MAX_HEALTH
  const [mine, theirs] = [
    me && state?.ill[me],
    partnerId && state?.ill[partnerId],
  ]
  const [health, theirHealth] = [healthOf(me), healthOf(partnerId)]
  useEffect(
    () => setPatient('own', mine ? { ...mine, health } : undefined),
    [mine, health],
  )
  useEffect(
    () =>
      setPatient(
        'partner',
        theirs ? { ...theirs, health: theirHealth } : undefined,
      ),
    [theirs, theirHealth],
  )

  const isDown = game?.doing.state === 'down'
  useEffect(() => {
    const game = latest.current
    if (!isDown || !game) return
    // Closes whatever else was open.
    game.open()
    game.close()
    game.carry(null)
    Object.assign(walker, roomToFall(walker, canStand))
    const fall = () => latest.current?.pose('collapse')
    fall()
    // Whatever else they were in the middle of ends on the floor as well.
    const again = setInterval(fall, 500)
    const lands = setTimeout(thud, LANDS_S * 1_000)
    return () => {
      clearInterval(again)
      clearTimeout(lands)
      latest.current?.pose(null)
    }
  }, [isDown])
  const theyAreDown = game?.partner?.doing.state === 'down'
  const isNear =
    game?.partner?.spot != null && game.partner.spot.place === game.place
  useEffect(() => {
    if (!theyAreDown || !isNear) return
    const lands = setTimeout(thud, LANDS_S * 1_000)
    return () => clearTimeout(lands)
    // Coming home to it later makes no sound.
  }, [theyAreDown])
  const theyAreIn = game?.partner?.doing.state === 'hospital'
  const wasWithThem = useRef(false)
  useEffect(() => {
    const { partner } = latest.current ?? {}
    if (theyAreIn && wasWithThem.current && partner)
      setSaid(
        `The ambulance took ${partner.name} along. Visiting hours are whenever.`,
      )
    wasWithThem.current = theyAreDown
  }, [theyAreIn, theyAreDown])
  const comesAt =
    (mine || undefined)?.sinking?.help?.at ??
    (theirs || undefined)?.sinking?.help?.at
  useEffect(() => {
    const until = comesAt ? comesAt - serverNow() : 0
    if (until > 1_000) siren(until / 1_000)
  }, [comesAt])

  const sleepless = state?.warned?.sleepless
  const warnedAt = sleepless?.at
  useEffect(() => {
    if (!sleepless || serverNow() - sleepless.at > STILL_NEWS_MS) return
    setSaid(SLEEPLESS[sleepless.stage - 1] ?? null)
    // One line for each warning, however often the rest changes.
  }, [warnedAt])

  /** Nobody puts out salad or a coin on the first evenings. */
  const tempts = game !== null && isHere(game.house.arrived, 'death')
  const bowl = useBowl(game) ?? 'dirty'
  const stage = isFull(bowl) ? bowl : null
  const emptied = view === 'salad' && isOpen && !stage && !dead
  // Somebody has given it back already.
  const isReturned = game?.carrying === BOWL && bowl !== 'clean'
  useEffect(() => {
    if (isReturned) latest.current?.carry(null)
  }, [isReturned])
  useEffect(() => {
    // Their partner was faster, so the next bowl does not open by itself.
    if (emptied) latest.current?.close()
  }, [emptied])

  if (!game || !state) return null
  const { house, place, run } = game
  const us = game.partner ? 'you both' : 'you'
  const free = !dead && game.doing.state === 'free'

  const eat = async () => {
    await run(async () => {
      const result = await eatSalad()
      if (result === 'warned') return
      game.close()
      if (result === 'ill') return
      setSaid(
        result === 'good'
          ? 'That was very good. Grandma knows how.'
          : 'You will not talk about the last ten minutes.',
      )
    })
  }
  const reach = async () => {
    game.pose('bend')
    setTimeout(() => latest.current?.pose(null), BENDS_DOWN_MS)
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
  const { partner } = game
  const there = partner?.spot
  if (partner && there && isNear && free && !game.seat) {
    const faceThem = () => {
      walker.turn = Math.atan2(there.x - walker.x, there.z - walker.z)
    }
    const beside = {
      group: 'partner',
      name: partner.name,
      x: there.x,
      z: there.z,
      y: 2.05,
    }
    if (theyAreDown && mover.doing?.id !== 'comfort')
      spots.push({
        ...beside,
        id: 'comfort',
        // The body lies a little to the side of where they stood.
        y: 1,
        reach: 1.6,
        rank: 1,
        label: `Hold ${partner.name}’s hand`,
        run: () => {
          game.carry(null)
          faceThem()
          game.pose('comfort')
        },
      })
    else if (
      partner.doing.state === 'free' &&
      theirs &&
      !theirs.sinking &&
      canNurse({ health: theirHealth, nursedAt: theirs.nursedAt }, now)
    )
      spots.push({
        ...beside,
        id: 'nurse',
        reach: 1.1,
        first: true,
        label: `Look after ${partner.name}`,
        run: () => {
          faceThem()
          game.pose('comfort')
          setTimeout(() => latest.current?.pose(null), NURSE_MS)
          void run(async () => {
            await nurse()
            setSaid(
              `${partner.name} has some color again. It took a lot of tea.`,
            )
          })
        },
      })
  }
  const partnerHasBowl = game.partner?.spot?.carrying === BOWL
  const bowlIsHere = bowl !== 'away' && !partnerHasBowl
  if (place === 'flat' && free && bowlIsHere && !game.carrying && !game.seat)
    spots.push({
      id: 'salad',
      x: 1.7,
      z: -4,
      y: 1.75,
      // It stands right under the pantry, so E offers both.
      group: 'kitchen-pantry',
      name: 'Pantry',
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
    const isSaved =
      last?.savedBy !== undefined || game.doing.state === 'hospital'
    const other = last?.who.find((id) => id !== me)
    const theirs = actor(other, game.outfit ? 0 : 1) ?? null
    const caller = last?.savedBy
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
        saved={
          isSaved
            ? {
                by: caller ? (caller === me ? 'you' : 'partner') : 'neighbours',
                visitor:
                  actor(
                    house.players.find(({ _id }) => _id !== me)?._id,
                    game.outfit ? 0 : 1,
                  ) ?? null,
              }
            : null
        }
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

  const canCall = game.doing.state === 'free' || game.doing.state === 'work'
  const emergency = (sinking: Sinking, name: string | null, down: boolean) => (
    <Emergency
      sinking={sinking}
      name={name}
      isDown={down}
      isNear={isNear}
      now={now}
      onCall={canCall ? () => void run(() => callHelp()) : null}
    />
  )

  return {
    call: dead
      ? null
      : mine && mine.sinking
        ? emergency(mine.sinking, null, isDown)
        : partner && theirs?.sinking && partner.doing.state !== 'asleep'
          ? emergency(theirs.sinking, partner.name, theyAreDown)
          : null,
    onPhone: isDown
      ? () => setSaid('Your phone is over there. You are over here.')
      : null,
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
    blocks: { town: [{ ...SIGNAL_POST, w: 0.2, d: 0.2 }] },
    icon:
      free &&
      theirs &&
      !theirs.sinking &&
      theirHealth <= LOOKS_ILL_BELOW &&
      partner
        ? {
            label: `${partner.name} does not look well`,
            detail: canNurse(
              { health: theirHealth, nursedAt: theirs.nursedAt },
              now,
            )
              ? `Go to ${partner.name} and look after them.`
              : 'They should sleep.',
            Icon: HeartIcon,
            leads: true,
            urgent: theirHealth <= VERY_WEAK,
          }
        : free && health <= LOOKS_ILL_BELOW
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
