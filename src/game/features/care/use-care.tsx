import { useMutation } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { lazy, useEffect, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import {
  CLIMBS_ON_LAP_AFTER_MS,
  HOLD_AGAIN_MS,
  STARTING_AFFECTION,
  affectionAt,
} from '../../../../convex/lib/care'
import { isGone } from '../../../../convex/lib/doing'
import { isBig } from '../../../../convex/lib/petLooks'
import { isTurnOf } from '../../../../convex/lib/settle'
import { PhoneIcon, WorkIcon } from '../../ui/icons'
import { serverNow } from '../../clock'
import { useNow } from '../../use-now'
import { petSpot } from '../../world/pet-spot'
import { catSpot, mover } from '../../world/walker'
import { useWash } from '../bath/use-bath'
import type { Additions, FeatureGame } from '../feature'
import { Boss } from './boss'
import { CallCard } from './call-card'
import { CallSettings } from './calls'
import { useBeckon } from './use-beckon'
import { hand, heldScene, setFeels } from './hand'
import type { Bond } from './hand'
import { holdOf, lapOf } from './lap'
import { purr, ring } from './sounds'
import { Stroking } from './stroking'
import { useHome } from '../../use-home'

const CloseUp = lazy(() => import('./close-up'))
const Hands = lazy(() => import('./hands'))

/** How long one stroke shows. */
const STROKE_SHOWS_MS = 2_200
const HANDS_MS = 500
/** A view left open without a stroke lets go of the pet after this long. */
const IDLE_VIEW_LETS_GO_MS = 60_000
const RINGS_EVERY_MS = 2_600
/** Asks again when it did not feel like it. */
const ASK_FOR_LAP_AGAIN_MS = 15_000

export function useCare(game: FeatureGame | null): Additions | null {
  const care =
    useHome('care', game ? { householdId: game.house._id } : 'skip') ?? null
  const { wash } = useWash(game)
  const [stroking, setStroking] = useState(false)
  const now = useNow()
  const cross = (care?.crossUntil ?? 0) > now

  useFeelings(care, cross, game?.house.species === 'cat')
  const stroke = care?.stroke
  const partnerId = game?.partner?.id
  useEffect(() => {
    if (!stroke?.place || stroke.by !== partnerId) return
    // One from before you came in is over.
    if (serverNow() - stroke.at < STROKE_SHOWS_MS)
      hand.doing.partner.stroke = { place: stroke.place, at: performance.now() }
  }, [stroke?.at, partnerId])
  const onLap = useLap(
    game,
    cross || (care?.held?.until ?? 0) > now || (care?.lapAgainAt ?? 0) > now,
  )

  const call = care?.call && care.call.until > now ? care.call : null
  /** Nobody picks up when they are dead, or already doing what the boss wants. */
  const isBusy =
    game !== null &&
    (isGone(game.doing.state) ||
      game.doing.state === 'down' ||
      game.doing.state === 'work')
  /** The call you let ring. The next one is heard again. */
  const [ignored, setIgnored] = useState<number | null>(null)
  const rings =
    call && !call.caught && call.until !== ignored && !game?.isOpen && !isBusy
      ? call
      : null
  const round = useHome(
    'settle',
    game ? { householdId: game.house._id } : 'skip',
  )?.round
  /** Your partner waits for your half of a game, and the boss can wait for that. */
  const isYourTurn = Boolean(game && round && isTurnOf(round, game.me._id))
  const isRinging = rings !== null
  useEffect(() => {
    if (!isRinging) return
    ring()
    const timer = setInterval(ring, RINGS_EVERY_MS)
    return () => clearInterval(timer)
  }, [isRinging])

  const { place, petAt, carrying } = game ?? {}
  const petIsHere =
    place === 'flat' &&
    (petAt === null || petAt?.at === 'flat' || petAt?.at === 'lap')
  const strokes = stroking && petIsHere && !carrying && !wash
  const [view, setView] = useState<'boss' | 'calls'>('boss')
  const [openedAt, setOpenedAt] = useState(0)
  const { beckon, notice } = useBeckon(game, care?.beckon ?? null, {
    isHere: petIsHere,
    // Nobody calls what is on their own lap.
    canCall:
      petIsHere &&
      !strokes &&
      !wash &&
      !(petAt?.at === 'lap' && petAt.userId === game?.me._id),
  })
  const strokedAt = Math.max(openedAt, care?.stroke?.at ?? 0)
  const isStill = strokes && !cross && now - strokedAt < IDLE_VIEW_LETS_GO_MS
  useHold(isStill, cross ? null : care?.held, now)
  const partnerAt = game?.partner?.spot
  hand.partner = partnerAt?.place === place ? (partnerAt ?? null) : null
  useEffect(() => {
    setFeels({ isClose: strokes })
    return () => setFeels({ isClose: false })
  }, [strokes])
  // Something else came up, such as a shift.
  useEffect(() => {
    if (stroking && !strokes) setStroking(false)
  }, [stroking, strokes])

  if (!game) return null
  const show = (what: typeof view) => () => {
    setView(what)
    game.open()
  }
  const showBoss = show('boss')
  return {
    spots:
      petIsHere && !carrying && !cross && !wash
        ? [
            petSpot(game.house.petName, {
              id: 'stroke',
              label: 'Stroke',
              run: () => {
                setOpenedAt(Date.now())
                setStroking(true)
              },
            }),
          ]
        : [],
    scenes: petIsHere
      ? {
          flat: (
            <>
              {strokes && <CloseUp />}
              <Hands />
            </>
          ),
        }
      : undefined,
    apps: [
      {
        id: 'boss',
        label: 'Boss',
        Icon: WorkIcon,
        on: 'phone',
        run: showBoss,
      },
      {
        id: 'calls',
        label: 'Calls',
        Icon: PhoneIcon,
        on: 'phone',
        group: 'you',
        run: show('calls'),
      },
    ],
    // The card above the phone says it already, unless something is in the way.
    icon:
      call && !game.isOpen && (!rings || strokes || isYourTurn)
        ? {
            label: 'Answer the boss',
            Icon: PhoneIcon,
            urgent: true,
            run: showBoss,
          }
        : null,
    call: rings && !isYourTurn && (
      <CallCard
        house={game.house}
        shiftId={rings.shiftId}
        onAnswer={showBoss}
        onIgnore={() => setIgnored(rings.until)}
        onFewer={show('calls')}
      />
    ),
    onPhone: rings ? showBoss : null,
    beckon,
    notice,
    sheet: !game.isOpen ? (
      strokes ? (
        <Stroking
          game={game}
          affection={
            care?.affection
              ? affectionAt(care.affection, now)
              : STARTING_AFFECTION
          }
          cross={cross}
          onAnswer={rings ? showBoss : null}
          onClose={() => setStroking(false)}
        />
      ) : undefined
    ) : view === 'calls' ? (
      <CallSettings
        calls={care?.calls ?? 'hourly'}
        run={game.run}
        onClose={game.close}
      />
    ) : (
      <Boss
        game={game}
        call={call}
        onLap={onLap}
        offUntil={care?.offUntil ?? 0}
        triedUntil={care?.triedUntil ?? 0}
      />
    ),
  }
}

type Care = FunctionReturnType<typeof api.care.current>

/** Lets the pet show what it feels, on the screens of both players. */
function useFeelings(care: Care, cross: boolean, isCat: boolean) {
  const [felt, setFelt] = useState<Bond>(null)
  /** Undefined until the server has answered: that stroke was before our time. */
  const seen = useRef<number | undefined>(undefined)
  const loaded = care !== null
  const { at = 0, feels, wary } = care?.stroke ?? {}
  useEffect(() => {
    if (!loaded) return
    const isNew = seen.current !== undefined && at > seen.current
    seen.current = at
    if (!isNew || !feels) return setFelt(null)
    setFelt(
      feels === 'enough' || feels === 'hates' ? 'hates' : wary ? 'wary' : feels,
    )
    if (feels === 'loves' && isCat) purr()
    const timer = setTimeout(() => setFelt(null), STROKE_SHOWS_MS)
    return () => clearTimeout(timer)
  }, [loaded, at, feels, wary, isCat])
  useEffect(() => {
    setFeels({ bond: cross ? 'cross' : felt })
    return () => setFeels({ bond: null })
  }, [cross, felt])
}

/** Keeps it in one place for a hand, the same on both screens. */
function useHold(
  strokes: boolean,
  held: NonNullable<Care>['held'] | undefined,
  now: number,
) {
  const hold = useMutation(api.care.hold)
  useEffect(() => {
    if (!strokes) return
    // Here it stops at once. The answer of the server may name another place.
    const { x, z, turn, on } = hand.at
    const spot = {
      x,
      z,
      turn,
      ...((on === 'bed' || on === 'sofa' || on === 'box') && { on }),
    } as const
    hand.held = heldScene(spot)
    // Refused when it has left by now, which the view notices by itself.
    const keep = () => void hold(spot).catch(() => undefined)
    keep()
    const timer = setInterval(keep, HOLD_AGAIN_MS)
    return () => clearInterval(timer)
  }, [strokes, hold])
  const stays = held && held.until > now ? held : null
  useEffect(() => {
    if (stays) hand.held = heldScene(stays)
    else if (!strokes) hand.held = null
  }, [stays, strokes])
}

/** Brings the pet to your lap, and tells it when you get up. */
function useLap(game: FeatureGame | null, refuses: boolean) {
  const climb = useMutation(api.care.climb)
  const leaveLap = useMutation(api.care.leaveLap)
  const { seat = null, petAt = null, me, partner, house } = game ?? {}
  const onLap = petAt?.at === 'lap' && petAt.userId === me?._id
  // A big one lies on both of you, whoever it came to.
  const shares =
    petAt?.at === 'lap' &&
    house !== undefined &&
    isBig(house.look) &&
    seat?.group === 'sofa'
  const partnerHolds =
    petAt?.at === 'lap' &&
    !onLap &&
    partner?.online &&
    partner.doing.state === 'free'
  const seatId =
    seat && house && lapOf(seat, house.look) !== null ? seat.id : null

  const waits =
    seatId !== null &&
    !refuses &&
    !onLap &&
    !partnerHolds &&
    (petAt === null || petAt.at === 'flat' || petAt.at === 'lap')
  useEffect(() => {
    if (!waits) return
    // It did not want to, or the connection is gone. It is asked again.
    const ask = () => void climb().catch(() => undefined)
    let again: ReturnType<typeof setInterval> | undefined
    const first = setTimeout(() => {
      ask()
      again = setInterval(ask, ASK_FOR_LAP_AGAIN_MS)
    }, CLIMBS_ON_LAP_AFTER_MS)
    return () => {
      clearTimeout(first)
      clearInterval(again)
    }
  }, [waits, seatId, climb])

  /** The seat you had it on. Null after a reload, which nobody is blamed for. */
  const heldOn = useRef<string | null>(null)
  useEffect(() => {
    if (!onLap) heldOn.current = null
    else if (seatId && !heldOn.current) heldOn.current = seatId
    else if (seatId !== heldOn.current || !seatId) {
      void leaveLap({ gotUp: heldOn.current !== null }).catch(() => undefined)
      heldOn.current = null
    }
  }, [onLap, seatId, leaveLap])

  // Your hands go to the pet once it is there and they have nothing else to do.
  const { pose, isOpen } = game ?? {}
  const holds = onLap && seat && house ? holdOf(seat, house.look) : null
  const group = seat?.group
  const latest = useRef(pose)
  latest.current = pose
  useEffect(() => {
    if (!holds || isOpen) return
    const timer = setInterval(() => {
      if (mover.doing?.id === 'sit' && catSpot.on === group)
        latest.current?.(holds)
    }, HANDS_MS)
    return () => {
      clearInterval(timer)
      if (mover.doing?.id === holds) latest.current?.(null)
    }
  }, [holds, group, isOpen])
  return (onLap && seatId !== null) || shares
}
