import { useMutation } from 'convex/react'
import { lazy, useEffect, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import { CATCHES_PER_GAME, countsNow } from '../../../../convex/lib/thread'
import { useHome } from '../../use-home'
import { useNow } from '../../use-now'
import type { Block } from '../../world/levels'
import { boxBlock } from '../../world/pet-places'
import { catSpot, walker } from '../../world/walker'
import type { Additions, FeatureGame } from '../feature'
import { ON_TABLE } from './places'
import { THREAD_LENGTH_M, THREAD, pickUp, pull, thread } from './thread'

const Thread = lazy(() => import('./scene'))

/** How often the page looks at what the pet does. */
const CHECK_PET_EVERY_MS = 150
/** Long enough for your partner's browser to hear of it. */
const PULL_TOLD_FOR_MS = 700
const NOTE_MS = 5_000
/** As wide as it is for a cat. */
const BOX: ReadonlyArray<Block> = [boxBlock(1)]
const NO_BOX: ReadonlyArray<Block> = []

export function useThread(game: FeatureGame | null): Additions | null {
  const care =
    useHome('care', game ? { householdId: game.house._id } : 'skip') ?? null
  const now = useNow()
  const played = useMutation(api.thread.played)
  const [isHeld, setHeld] = useState(false)
  const [catches, setCatches] = useState(0)
  const [note, setNote] = useState<string | null>(null)

  const { place, carrying, partner, me, outfit, petAt, carry } = game ?? {}
  const inFlat = place === 'flat'
  const isMine = carrying === THREAD
  const { spot } = partner ?? {}
  const isTheirs = spot?.place === 'flat' && spot.carrying === THREAD
  const whose = isMine && inFlat ? 'own' : isTheirs && inFlat ? 'partner' : null

  // It stays at home. And there is only one, if you both took it at once.
  const letsGo = isMine && (!inFlat || (isTheirs && outfit === 1))
  useEffect(() => {
    if (letsGo) carry?.(null)
  }, [letsGo, carry])

  const latest = useRef(partner)
  latest.current = partner
  useEffect(() => {
    if (!whose) return
    pickUp(whose, () => {
      if (whose === 'own') return walker
      const there = latest.current?.now() ?? latest.current?.spot
      return there?.place === 'flat' ? there : null
    })
    const timer = setInterval(() => {
      setHeld(thread.held !== null)
      setCatches(thread.catches)
    }, CHECK_PET_EVERY_MS)
    return () => {
      clearInterval(timer)
      pickUp(null, () => null)
      setHeld(false)
      setCatches(0)
    }
  }, [whose])

  const holder = whose === 'own' ? me?._id : partner?.id
  const caller = care?.beckon?.by
  useEffect(() => {
    thread.hasCalled = caller !== undefined && caller === holder
  }, [caller, holder])

  const pulls = isTheirs && spot.gesture?.id === 'tug' && spot.gesture.count
  useEffect(() => {
    if (pulls !== false) pull()
  }, [pulls])

  const petName = game?.house.petName
  const isGame =
    whose === 'own' &&
    catches >= CATCHES_PER_GAME &&
    countsNow(care?.chasedAt, now)
  useEffect(() => {
    if (!isGame) return
    thread.catches = 0
    setCatches(0)
    // Refused when it has just left. Then it has to catch it again.
    played()
      .then((counts) => {
        if (counts)
          setNote(`${petName} had a great time, and none of it cost anything.`)
      })
      .catch(() => undefined)
  }, [isGame, played, petName])
  useEffect(() => {
    if (!note) return
    const timer = setTimeout(() => setNote(null), NOTE_MS)
    return () => clearTimeout(timer)
  }, [note])

  if (!game || !inFlat) return null
  const { house } = game
  const canPlay = petAt === null || petAt?.at === 'flat'
  const isCross = (care?.crossUntil ?? 0) > now
  const pullIt = () => {
    pull()
    setHeld(false)
    if (game.seat) return
    game.pose('tug')
    setTimeout(() => game.pose(null), PULL_TOLD_FOR_MS)
  }
  return {
    spots: [
      ...(!carrying && !whose && !game.seat
        ? [
            {
              id: 'thread',
              x: ON_TABLE.x,
              y: 0.95,
              z: ON_TABLE.z,
              label: 'Take the thread',
              run: () => game.carry(THREAD),
            },
          ]
        : []),
      ...(whose === 'own' && isHeld
        ? [
            {
              // Not grouped with the rest you do to the pet: a menu would be
              // too slow for this. Its place is read when it is needed.
              id: 'tug',
              get x() {
                return catSpot.x
              },
              get z() {
                return catSpot.z
              },
              y: 0.05,
              label: 'Pull it away',
              reach: THREAD_LENGTH_M + 0.8,
              rank: 1 as const,
              run: pullIt,
            },
          ]
        : []),
    ],
    scenes: {
      flat: (
        <Thread isOut={whose !== null} blocks={house.floorBox ? BOX : NO_BOX} />
      ),
    },
    inHand: isMine
      ? {
          name: 'Ball of thread',
          hint: !canPlay
            ? `${house.petName} is busy with something else.`
            : isCross
              ? `${house.petName} wants to be left alone.`
              : isHeld
                ? `${house.petName} has got it. Pull it away or walk on.`
                : `Walk around and ${house.petName} hunts the end of it.`,
        }
      : null,
    notice: note,
  }
}
