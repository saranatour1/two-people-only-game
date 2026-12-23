import { useMutation } from 'convex/react'
import { ConvexError } from 'convex/values'
import { lazy, useEffect, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import type { Look } from '../../../../convex/lib/look'
import { mover, walker } from '../../world/walker'
import type { Additions, FeatureGame } from '../feature'
import { Dressing } from './dressing'
import { CLOSET_SPOT, DOORS, standFor } from './places'
import { changeInto } from './rail'
import type { Dyes } from './rail'
import { setOpen } from './state'

const Contents = lazy(() => import('./scene'))
const CloseUp = lazy(async () => ({
  default: (await import('./scene')).CloseUp,
}))

/** One turn in front of the mirror, in seconds. */
const TWIRL = 0.6

export function useCloset(game: FeatureGame | null): Additions | null {
  const dress = useMutation(api.users.dress).withOptimisticUpdate(
    (store, { look }) => {
      const now = store.getQuery(api.game.current, {})
      if (now)
        store.setQuery(
          api.game.current,
          {},
          { ...now, me: { ...now.me, look } },
        )
    },
  )
  const [dyes, setDyes] = useState<Dyes>({})
  const [problem, setProblem] = useState<string | null>(null)
  const [stand, setStand] = useState<{ x: number; z: number } | null>(null)
  const [isThere, setIsThere] = useState(false)

  const isHome = game?.place === 'flat' && game.doing.state === 'free'
  const isAsked = game?.isOpen ?? false
  const isDressing = isAsked && isHome && stand !== null
  const latest = useRef(game)
  latest.current = game
  // Something else came up, such as a shift.
  useEffect(() => {
    if (isAsked && !isDressing) latest.current?.close()
  }, [isAsked, isDressing])
  useEffect(() => {
    if (!isDressing) return
    setProblem(null)
    return () => {
      setIsThere(false)
      if (mover.doing?.id === 'dress') latest.current?.pose(null)
    }
  }, [isDressing])

  const { spot, look: partnerLook } = game?.partner ?? {}
  const partnerIsThere = spot?.place === 'flat' && spot.gesture?.id === 'dress'
  const isOpen =
    game?.place === 'flat' && ((isDressing && isThere) || partnerIsThere)
  useEffect(() => setOpen(isOpen), [isOpen])

  const look = game?.me.look ?? null
  useTwirl(isDressing && isThere, look?.outfit)
  if (!game || !look) return null

  const wear = async (next: Look) => {
    try {
      await dress({ look: next })
      setProblem(null)
    } catch (error) {
      setProblem(
        error instanceof ConvexError && typeof error.data === 'string'
          ? error.data
          : 'That did not work. Try again.',
      )
    }
  }
  const inIt = !isDressing && partnerIsThere && partnerLook ? partnerLook : look
  return {
    spots:
      isHome && !game.carrying && !game.seat && !game.isOpen
        ? [
            {
              id: 'closet',
              ...CLOSET_SPOT,
              label: 'Open closet',
              run: () => {
                const at = spot?.place === 'flat' ? spot : null
                setStand(standFor(game.outfit, at))
                game.open()
              },
            },
          ]
        : [],
    blocks: isOpen ? { flat: DOORS } : undefined,
    scenes: {
      flat: (
        <>
          <Contents worn={inIt} dyes={isDressing ? dyes : NOT_DYED} />
          {isDressing && (
            <CloseUp
              stand={stand}
              onReady={() => {
                game.pose('dress')
                setIsThere(true)
              }}
            />
          )}
        </>
      ),
    },
    sheet: isDressing ? (
      <Dressing
        look={look}
        problem={problem}
        onOutfit={(outfit) => {
          if (outfit === look.outfit) return
          const next = changeInto(look, dyes, outfit)
          setDyes(next.dyes)
          void wear(next.look)
        }}
        onColor={(colors) => void wear({ ...look, ...colors })}
        onClose={game.close}
      />
    ) : undefined,
  }
}
/** Your partner's closet holds the clothes as they come. */
const NOT_DYED: Dyes = {}

/** Turns you around once in new clothes. */
function useTwirl(isThere: boolean, outfit: Look['outfit'] | undefined) {
  const before = useRef(outfit)
  useEffect(() => {
    const isNew = isThere && before.current !== outfit
    before.current = outfit
    if (!isNew || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let frame = 0
    let last = performance.now()
    let left = Math.PI * 2
    const turn = (now: number) => {
      const by = Math.min(
        left,
        (Math.max(0, now - last) / 1000 / TWIRL) * Math.PI * 2,
      )
      last = now
      left -= by
      walker.turn += by
      if (left > 0) frame = requestAnimationFrame(turn)
    }
    frame = requestAnimationFrame(turn)
    return () => {
      cancelAnimationFrame(frame)
      // All the way round, also when the next clothes came first.
      walker.turn += left
    }
  }, [isThere, outfit])
}
