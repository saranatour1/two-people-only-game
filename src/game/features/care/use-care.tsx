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

const STROKE_SHOWS_MS = 2_200
const HANDS_MS = 500
const IDLE_VIEW_LETS_GO_MS = 60_000
const RINGS_EVERY_MS = 2_600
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
    if (serverNow() - stroke.at < STROKE_SHOWS_MS)
      hand.doing.partner.stroke = { place: stroke.place, at: performance.now() }
  }, [stroke?.at, partnerId])
  const onLap = useLap(
    game,
    cross || (care?.held?.until ?? 0) > now || (care?.lapAgainAt ?? 0) > now,
  )

  const call = care?.call && care.call.until > now ? care.call : null
  const isBusy =
    game !== null &&
    (isGone(game.doing.state) ||
      game.doing.state === 'down' ||
      game.doing.state === 'work')
  const [ignored, setIgnored] = useState<number | null>(null)
  const rings =
    call && !call.caught && call.until !== ignored && !game?.isOpen && !isBusy
      ? call
      : null
  const round = useHome(
    'settle',
    game ? { householdId: game.house._id } : 'skip',
  )?.round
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

function useFeelings(care: Care, cross: boolean, isCat: boolean) {
  const [felt, setFelt] = useState<Bond>(null)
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

function useHold(
  strokes: boolean,
  held: NonNullable<Care>['held'] | undefined,
  now: number,
) {
  const hold = useMutation(api.care.hold)
  useEffect(() => {
    if (!strokes) return
    const { x, z, turn, on } = hand.at
    const spot = {
      x,
      z,
      turn,
      ...((on === 'bed' || on === 'sofa' || on === 'box') && { on }),
    } as const
    hand.held = heldScene(spot)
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

function useLap(game: FeatureGame | null, refuses: boolean) {
  const climb = useMutation(api.care.climb)
  const leaveLap = useMutation(api.care.leaveLap)
  const { seat = null, petAt = null, me, partner, house } = game ?? {}
  const onLap = petAt?.at === 'lap' && petAt.userId === me?._id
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

  const heldOn = useRef<string | null>(null)
  useEffect(() => {
    if (!onLap) heldOn.current = null
    else if (seatId && !heldOn.current) heldOn.current = seatId
    else if (seatId !== heldOn.current || !seatId) {
      void leaveLap({ gotUp: heldOn.current !== null }).catch(() => undefined)
      heldOn.current = null
    }
  }, [onLap, seatId, leaveLap])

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
