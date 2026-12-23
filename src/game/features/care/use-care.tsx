import { useMutation, useQuery } from 'convex/react'
import { lazy, useEffect, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import {
  CLIMB_AFTER_MS,
  STARTING_AFFECTION,
  affectionAt,
} from '../../../../convex/lib/care'
import { PhoneIcon, WorkIcon } from '../../ui/icons'
import { useNow } from '../../use-now'
import { petSpot } from '../../world/pet-spot'
import type { Additions, FeatureGame } from '../feature'
import { Boss } from './boss'
import { hand, setBond } from './hand'
import { lapOf } from './lap'
import { purr, ring } from './sounds'
import { Stroking } from './stroking'

const CloseUp = lazy(() => import('./close-up'))

/** How long one stroke shows, and keeps the pet where it is. */
const STROKE_SHOWS_MS = 2_200
const RINGS_EVERY_MS = 2_600
/** Asks again when it did not feel like it. */
const TRY_AGAIN_MS = 15_000

export function useCare(game: FeatureGame | null): Additions | null {
  const care =
    useQuery(
      api.care.current,
      game ? { householdId: game.house._id } : 'skip',
    ) ?? null
  const [stroking, setStroking] = useState(false)
  const now = useNow()
  const cross = (care?.crossUntil ?? 0) > now

  useFeelings(care?.stroke?.at, care?.stroke?.feels, {
    cross,
    stroking,
    isCat: game?.house.species === 'cat',
  })
  const onLap = useLap(game, cross)

  const call = care?.call && care.call.until > now ? care.call : null
  const rings = call && !call.caught && !game?.isOpen ? call.until : null
  useEffect(() => {
    if (!rings) return
    ring()
    const timer = setInterval(ring, RINGS_EVERY_MS)
    return () => clearInterval(timer)
  }, [rings])

  const { place, petAt, carrying } = game ?? {}
  const petIsHere =
    place === 'flat' &&
    (petAt === null || petAt?.at === 'flat' || petAt?.at === 'lap')
  const strokes = stroking && petIsHere && !carrying
  // Something else came up, such as a shift.
  useEffect(() => {
    if (stroking && !strokes) setStroking(false)
  }, [stroking, strokes])

  if (!game) return null
  return {
    spots:
      petIsHere && !carrying && !cross
        ? [
            petSpot(game.house.petName, {
              id: 'stroke',
              label: 'Stroke',
              run: () => setStroking(true),
            }),
          ]
        : [],
    scenes: strokes ? { flat: <CloseUp /> } : undefined,
    apps: [
      {
        id: 'boss',
        label: 'Boss',
        Icon: WorkIcon,
        on: 'phone',
        run: game.open,
      },
    ],
    icon:
      call && !game.isOpen
        ? {
            label: 'The boss is calling',
            Icon: PhoneIcon,
            urgent: true,
            run: game.open,
          }
        : null,
    notice: rings ? 'The boss is calling' : null,
    sheet: game.isOpen ? (
      <Boss game={game} call={call} onLap={onLap} offUntil={care?.offUntil} />
    ) : strokes ? (
      <Stroking
        game={game}
        affection={
          care?.affection
            ? affectionAt(care.affection, now)
            : STARTING_AFFECTION
        }
        cross={cross}
        onClose={() => setStroking(false)}
      />
    ) : undefined,
  }
}

/** Lets the pet show what it feels, on the screens of both players. */
function useFeelings(
  strokedAt: number | undefined,
  feels: string | undefined,
  {
    cross,
    stroking,
    isCat,
  }: { cross: boolean; stroking: boolean; isCat: boolean },
) {
  const [felt, setFelt] = useState<{ at?: number; feels?: string }>({})
  const seen = useRef<number | null>(null)
  useEffect(() => {
    // Only strokes that happen while we are watching count.
    const isNew = seen.current !== null && strokedAt !== seen.current
    seen.current = strokedAt ?? 0
    if (!isNew || !strokedAt) return
    setFelt({ at: strokedAt, feels })
    if (feels === 'loves' && isCat) purr()
    const timer = setTimeout(() => setFelt({}), STROKE_SHOWS_MS)
    return () => clearTimeout(timer)
  }, [strokedAt, feels, isCat])
  const { feels: shown } = felt
  useEffect(() => {
    hand.stays = !cross && (stroking || shown !== undefined)
    setBond(
      cross || shown === 'hates' || shown === 'enough'
        ? 'cross'
        : shown
          ? 'petted'
          : null,
    )
    return () => {
      hand.stays = false
      setBond(null)
    }
  }, [cross, stroking, shown])
}

/** Brings the pet to your lap, and tells it when you get up. */
function useLap(game: FeatureGame | null, cross: boolean) {
  const climb = useMutation(api.care.climb)
  const leaveLap = useMutation(api.care.leaveLap)
  const { seat = null, petAt = null, me, partner, house } = game ?? {}
  const onLap = petAt?.at === 'lap' && petAt.userId === me?._id
  const partnerHolds =
    petAt?.at === 'lap' &&
    !onLap &&
    partner?.online &&
    partner.doing.state === 'free'
  const seatId =
    seat && house && lapOf(seat, house.look) !== null ? seat.id : null

  const waits =
    seatId !== null &&
    !cross &&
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
      again = setInterval(ask, TRY_AGAIN_MS)
    }, CLIMB_AFTER_MS)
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
  return onLap && seatId !== null
}
