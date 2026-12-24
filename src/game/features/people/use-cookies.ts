import { useMutation } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { useEffect, useRef } from 'react'
import { api } from '../../../../convex/_generated/api'
import {
  CRUMBS_LIE_FOR_MS,
  OUTBURSTS,
  RANTS,
  APOLOGY_COSTS,
  areCookiesOut,
} from '../../../../convex/lib/cookies'
import {
  STRANGER,
  withSpeciesName,
  isFurious,
} from '../../../../convex/lib/people'
import { play } from '../../sounds/play'
import { shatter } from '../../sounds/doors'
import type { Spot } from '../../world/spot'
import { makeMove, mover, onStub, walker } from '../../world/walker'
import type { FeatureGame } from '../feature'
import { useNews } from '../use-news'
import { bodyOf } from './folk'
import type { Speech } from './folk'
import { BESIDE_STOOL, RUNNING_FROM_SPEED, STOOL, balance } from './stool'
import { formatMoney } from '~/lib/format'

export const COOKIES = 'people-cookies'

type Town = NonNullable<FunctionReturnType<typeof api.people.town>>
type Said = Omit<Speech, 'id' | 'count'>

const LOOKS_EVERY_MS = 100
/** Metres from which she sees you, and how long she needs to breathe in. */
const GRANDMA_SEES_WITHIN_M = 11
const BREATHES_MS = 14_000
/** Until she tears her door open again. */
const DOOR_AGAIN_MS = 30_000
/** How loud it is from the next room. */
const VOLUME_THROUGH_WALL = 0.35

const PLACES = ['flat', 'stairs', 'town'] as const

const pick = <T>(list: ReadonlyArray<T>) =>
  list[Math.floor(Math.random() * list.length)]

/** Grandma's cookies: carrying them, breaking them, and what she says then. */
export function useCookies({
  game,
  town,
  now,
  isHome,
  inTown,
  isTalking,
  say,
  ask,
  note,
  ring,
}: {
  game: FeatureGame | null
  town: Town | null | undefined
  now: number
  /** Whether she is there to open her door, or to be met in the street. */
  isHome: boolean
  inTown: boolean
  isTalking: boolean
  say: (said: Said) => void
  ask: (question: () => Promise<Said>) => Promise<boolean>
  note: (text: string) => void
  ring: () => void
}) {
  const smash = useMutation(api.cookies.smash)
  const bringIn = useMutation(api.cookies.bringIn)
  const sorry = useMutation(api.cookies.sorry)

  const place = game?.place
  const holds = game?.carrying === COOKIES
  const cookies = town?.cookies ?? null
  const isOut = town != null && areCookiesOut(cookies, now)
  const onStool = isOut && !holds && game?.partner?.spot?.carrying !== COOKIES
  const isMad = town != null && isFurious(town.known.grandma ?? STRANGER, now)

  const breakThem = (
    how: 'smashed' | 'dropped' | 'knocked',
    { x, z }: { x: number; z: number },
  ) => {
    const seen = PLACES.find((one) => one === place)
    if (holds) game?.carry(null)
    // Without the server the plate is back on its stool, as if nothing was.
    void smash({ how, crumbs: seen ? { place: seen, x, z } : null }).catch(
      () => undefined,
    )
  }
  const latest = useRef({ breakThem, note, say, ring, onStool, place })
  latest.current = { breakThem, note, say, ring, onStool, place }

  // A plate in your hands does not like it when you run.
  useEffect(() => {
    if (!holds) return
    let ran = 0
    let warned = false
    let before = performance.now()
    const timer = setInterval(() => {
      const at = performance.now()
      const seconds = Math.min(0.3, (at - before) / 1000)
      before = at
      const next = balance(ran, mover, seconds)
      ran = next.ran
      if (next.plate === 'falls') {
        clearInterval(timer)
        latest.current.breakThem('dropped', {
          x: walker.x + Math.sin(walker.turn) * 0.5,
          z: walker.z + Math.cos(walker.turn) * 0.5,
        })
      } else if (next.plate === 'slides' && !warned) {
        warned = true
        latest.current.note('The cookies are sliding. Walk!')
      } else if (next.plate === 'fine') warned = false
    }, LOOKS_EVERY_MS)
    return () => clearInterval(timer)
  }, [holds])

  // Nor does a stool that somebody runs into.
  useEffect(
    () =>
      onStub((on) => {
        const { onStool, place, breakThem, note } = latest.current
        if (on !== 'stool' || place !== 'stairs' || !onStool) return
        if (mover.speed > RUNNING_FROM_SPEED) breakThem('knocked', BESIDE_STOOL)
        else note('The cookies wobble. Something moves behind the peephole.')
      }),
    [],
  )

  // Both of you hear it, and then her.
  const broken = useNews(
    town && (cookies?.broken !== undefined ? { at: cookies.goneAt } : null),
  )
  const crumbs = cookies?.broken
  const heard = useRef({ crumbs, isHome, inTown })
  heard.current = { crumbs, isHome, inTown }
  /** When she last shouted, and last tore her door open. */
  const shouted = useRef({ at: 0, door: 0 })
  useEffect(() => {
    if (!broken) return
    const { place, say } = latest.current
    const { crumbs, isHome, inTown } = heard.current
    if (crumbs?.place === place) play(shatter)
    else if (place !== 'town' && crumbs && crumbs.place !== 'town')
      play(shatter, { volume: VOLUME_THROUGH_WALL })
    const isThere = place === 'stairs' ? isHome : place === 'town' && inTown
    if (!isThere) return
    say({
      says: OUTBURSTS[broken.at % OUTBURSTS.length],
      feels: 'furious',
      liked: false,
    })
  }, [broken])

  // Whoever did it does not get past her any more.
  const isFree = game?.doing.state === 'free' && !game.isOpen
  const species = game?.house.species ?? 'cat'
  const brokeAt = cookies?.goneAt ?? 0
  useEffect(() => {
    if (!isMad || !isFree || isTalking) return
    // She is still busy with the outburst itself.
    const at = Math.max(shouted.current.at, brokeAt)
    const door = Math.max(shouted.current.door, brokeAt)
    const { say, ring } = latest.current
    const isDoor = place === 'stairs' && isHome
    if (isDoor ? now - door < DOOR_AGAIN_MS : now - at < BREATHES_MS) return
    if (!isDoor) {
      const { x, z } = bodyOf('grandma')
      if (place !== 'town' || !inTown) return
      if (Math.hypot(x - walker.x, z - walker.z) > GRANDMA_SEES_WITHIN_M) return
    }
    shouted.current = { at: now, door: isDoor ? now : door }
    if (isDoor) ring()
    say({
      says: withSpeciesName(pick(RANTS), species),
      feels: 'furious',
      liked: false,
    })
  }, [isMad, isFree, isTalking, place, isHome, inTown, now, species, brokeAt])

  const name = town?.changed.grandma?.name ?? 'Grandma Hilde'
  const stool = {
    group: 'people-cookies',
    name: `${name}’s cookies`,
    // In front of it: the cork board and the sign are on either side.
    x: STOOL.x + 0.35,
    z: STOOL.z,
    y: 0.85,
    reach: 1.15,
  }
  const spots: Array<Spot> =
    place === 'stairs' && onStool
      ? [
          {
            ...stool,
            id: 'people-cookies-take',
            label: 'Carry them in for her',
            run: () => {
              game!.carry(COOKIES)
              note(`Bring them to ${name}. Slowly.`)
            },
          },
          {
            ...stool,
            id: 'people-cookies-smash',
            label: 'Smash them',
            run: () => {
              makeMove('jump')
              breakThem('smashed', BESIDE_STOOL)
            },
          },
        ]
      : []

  return {
    spots,
    onStool,
    isMad,
    /** Whether she is furious at one of you, which both of you can see. */
    looksMad:
      town != null && isFurious({ likes: 0, furiousAt: town.furiousAt }, now),
    crumbs:
      cookies?.broken && now - cookies.goneAt < CRUMBS_LIE_FOR_MS
        ? cookies.broken
        : null,
    inHand: holds
      ? {
          name: `${name}’s cookies`,
          hint: `Take them to ${name}. Walk, do not run or jump.`,
        }
      : null,
    /** What you can do about it when you talk to her. */
    withHer: [
      ...(holds
        ? [
            {
              what: 'cookies',
              label: 'Give her the cookies',
              act: async () => {
                if (await ask(() => bringIn())) game!.carry(null)
              },
            },
          ]
        : []),
      ...(isMad
        ? [
            {
              what: 'sorry',
              label: `Say sorry, ${formatMoney(APOLOGY_COSTS)}`,
              act: () => void ask(() => sorry()),
            },
          ]
        : []),
    ],
  }
}
