import { useMutation } from 'convex/react'
import { lazy, useEffect, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import { HOLD_AGAIN_MS } from '../../../../convex/lib/care'
import { findPetLook } from '../../../../convex/lib/petLooks'
import {
  ASK_AGAIN_MS,
  WHOLE_TRICK_MS,
  THINKS_ABOUT_IT_MS,
  knowsIt,
  lessonAt,
  lessonEnds,
  isTiredOfLearning,
  shareTaughtBy,
  showAt,
} from '../../../../convex/lib/trick'
import { serverNow } from '../../clock'
import { play } from '../../sounds/play'
import { useHome } from '../../use-home'
import { useNow } from '../../use-now'
import { FLAT_EITHER_WAY } from '../../world/levels'
import { petRadius } from '../../world/pet-places'
import type { Scene } from '../../world/pet-places'
import { petSpot } from '../../world/pet-spot'
import { mover, standAt, walker } from '../../world/walker'
import { useWash } from '../bath/use-bath'
import { comeTo } from '../care/come'
import { hand, setFeels } from '../care/hand'
import { floorWith } from '../care/kneel'
import { purr } from '../care/sounds'
import type { Additions, FeatureGame } from '../feature'
import { sideOf, viewFrom } from '../treats/places'
import { trick } from './paw'
import { click } from './sounds'
import { Teaching } from './teaching'

const CloseUp = lazy(() => import('../care/close-up'))

/** From where its paw lands to your middle, in metres. */
const PAW_TO_YOU_M = 0.42
/** A paw lands closer than its nose does when it stands: this much of `reach`. */
const PAW_SHARE_OF_REACH = 0.62
/**
 * The camera looks lower than for a tube: at the paw, above the panel. In a
 * small window it looks at the pet, which today's card would hide otherwise.
 */
const CAMERA_AIMS = {
  wide: { ahead: 1.3, high: 0.45 },
  tall: { ahead: 0.9, high: 0.75 },
  low: { ahead: 0.3, high: 0.45 },
}
/** A window lower than this is a phone on its side, in pixels. */
const LOW_WINDOW_PX = 500

function aimsFor(width: number, height: number) {
  if (width < height) return CAMERA_AIMS.tall
  return height < LOW_WINDOW_PX ? CAMERA_AIMS.low : CAMERA_AIMS.wide
}
const LOOKS_MS = 150
/** How long it shows what it thinks of a "Good!". */
const FEELING_SHOWN_MS = 1_100
const NOTE_MS = 6_000

/** Your hand is out, for a lesson or for the paw itself. */
type Session = {
  place: Scene
  view: ReturnType<typeof viewFrom>
  /** By the server's clock. Anything from before is not about this one. */
  at: number
}

export function useTrick(game: FeatureGame | null): Additions | null {
  const care =
    useHome('care', game ? { householdId: game.house._id } : 'skip') ?? null
  const { wash } = useWash(game)
  const now = useNow()
  const teach = useMutation(api.trick.teach)
  const praise = useMutation(api.trick.praise)
  const stop = useMutation(api.trick.stop)
  const ask = useMutation(api.trick.ask)
  const [session, setSession] = useState<Session | null>(null)
  const [isThere, setThere] = useState(false)
  const [note, setNote] = useState<string | null>(null)

  const { place, petAt, carrying, me, house, seat } = game ?? {}
  // A page that is newer than the server hears nothing about it.
  const known = care?.trick ?? null
  const isLearned = knowsIt(known)
  const lesson = lessonAt(known, now)
  const show = showAt(known, now)
  const inFlat = place === 'flat'
  const petIsHere = inFlat && (petAt === null || petAt?.at === 'flat')
  const isFree =
    petIsHere && !carrying && !seat && !wash && (care?.crossUntil ?? 0) <= now
  const holds = session !== null && isFree && !game?.isOpen
  const species = findPetLook(house?.look).species

  const own = holds ? session : null
  const isTheirs = (one: { by: string } | null) =>
    one !== null && inFlat && one.by !== me?._id
  const whose = own ? 'own' : isTheirs(lesson ?? show) ? 'partner' : null

  // Something else came up, such as a shift, or a hand it did not like.
  useEffect(() => {
    if (session && !holds) setSession(null)
  }, [session, holds])

  // What the pet and the hands see of it, on both screens.
  Object.assign(trick, { whose, species, lesson, show })
  useEffect(() => {
    if (!whose) return
    const { doing } = hand
    doing[whose] = { ...doing[whose], paw: true }
    return () => {
      doing[whose] = { ...doing[whose], paw: false }
    }
  }, [whose])

  const latest = useRef(game)
  latest.current = game
  useEffect(() => {
    if (!own) return
    latest.current?.pose('kneel')
    // Nobody has to see what it wishes for, over your head.
    setFeels({ isClose: true })
    const timer = setInterval(() => {
      setThere(trick.isThere)
      // You got up and walked away.
      if (mover.doing?.id !== 'kneel') setSession(null)
    }, LOOKS_MS)
    return () => {
      clearInterval(timer)
      setThere(false)
      setFeels({ isClose: false })
      if (mover.doing?.id === 'kneel') latest.current?.pose(null)
    }
  }, [own])

  const isLesson = own !== null && !isLearned
  useEffect(() => {
    if (!isLesson || !own) return
    const { x, z, turn } = own.place
    const again = setInterval(() => {
      // It has learned it meanwhile, or was called away.
      teach({ x, z, turn }).catch(() => undefined)
    }, HOLD_AGAIN_MS)
    return () => {
      clearInterval(again)
      void stop().catch(() => undefined)
    }
  }, [isLesson, own, teach, stop])

  const petName = house?.petName ?? ''
  const mine = lesson && lesson.by === me?._id ? lesson : null
  const isOver =
    own !== null &&
    (isLearned
      ? show === null && now - own.at > WHOLE_TRICK_MS
      : mine !== null && now > lessonEnds(mine.since, species))
  useEffect(() => {
    if (!isOver) return
    setSession(null)
    if (!isLearned) setNote(`${petName} has had enough school for now.`)
  }, [isOver, isLearned, petName])

  // What it thinks of being praised, for both of you.
  const { at: saidAt = 0, right } = lesson?.last ?? {}
  useEffect(() => {
    if (!saidAt || serverNow() - saidAt > FEELING_SHOWN_MS) return
    setFeels({ bond: right ? 'likes' : 'wary' })
    const timer = setTimeout(() => setFeels({ bond: null }), FEELING_SHOWN_MS)
    return () => {
      clearTimeout(timer)
      setFeels({ bond: null })
    }
  }, [saidAt, right])

  /** Undefined until the server has answered: it may have known it for long. */
  const knew = useRef<boolean | undefined>(undefined)
  const isLoaded = care !== null
  const myShare = known && me ? shareTaughtBy(known, me._id) : 0
  const partnerName = game?.partner?.name ?? 'your partner'
  useEffect(() => {
    if (!isLoaded) return
    const isNew = knew.current === false && isLearned
    knew.current = isLearned
    if (isNew)
      setNote(
        `${petName} can give paw now. ${myShare >= 0.5 ? 'You' : partnerName} did most of the teaching.`,
      )
  }, [isLoaded, isLearned, petName, myShare, partnerName])

  const { at: shownAt = 0, gives } = show ?? {}
  const isYours = show !== null && show.by === me?._id
  useEffect(() => {
    if (!shownAt) return
    const timer = setTimeout(
      () => {
        if (gives) {
          if (species === 'cat') purr()
        } else if (isYours)
          setNote(`${petName} knows what you want, and would rather not.`)
      },
      Math.max(0, shownAt + THINKS_ABOUT_IT_MS - serverNow()),
    )
    return () => clearTimeout(timer)
  }, [shownAt, gives, isYours, petName, species])

  useEffect(() => {
    if (!note) return
    const timer = setTimeout(() => setNote(null), NOTE_MS)
    return () => clearTimeout(timer)
  }, [note])

  if (!game || !house) return null

  /** Down on your knees with a hand out, and the pet comes to it. */
  const holdOut = () =>
    void game.run(async () => {
      const { petTraits } = await import('../../world/pet-body')
      const { climbs, reach, top, box } = petTraits(house.look)
      const level = house.floorBox ? floorWith(box) : FLAT_EITHER_WAY
      const there = comeTo(level, walker, {
        radius: petRadius(climbs),
        reach: reach * PAW_SHARE_OF_REACH + PAW_TO_YOU_M,
      })
      const { x, z, turn } = there
      await (isLearned ? ask({ x, z, turn }) : teach({ x, z, turn }))
      standAt({
        x: walker.x,
        z: walker.z,
        turn: Math.atan2(x - walker.x, z - walker.z),
      })
      setNote(null)
      const side = sideOf(level, there, reach)
      setSession({
        place: there,
        view: (width, height) => {
          const { ahead, high } = aimsFor(width, height)
          const aims = { reach: reach * ahead, top: top * high }
          return viewFrom(there, side, aims)(width, height)
        },
        at: serverNow(),
      })
    })

  const say = () => {
    // It is still on its way, and would not know what you mean.
    if (!trick.isThere) return
    play(click)
    praise({ at: serverNow() }).catch(() => setSession(null))
  }

  const isBusy = lesson !== null || show !== null
  const isTired = isLearned
    ? now - (known?.show?.at ?? -Infinity) < ASK_AGAIN_MS
    : isTiredOfLearning(known, now)
  return {
    spots:
      care && isFree && !holds && !isBusy
        ? [
            petSpot(petName, {
              id: 'trick',
              label: isLearned
                ? isTired
                  ? `${petName} has just been asked`
                  : 'Ask for its paw'
                : isTired
                  ? `${petName} needs a break from school`
                  : 'Teach it to give paw',
              off: isTired,
              run: holdOut,
            }),
          ]
        : [],
    // Your hand has something to do.
    alone: own !== null,
    scenes: own ? { flat: <CloseUp view={own.view} /> } : undefined,
    notice: note,
    sheet: isLesson ? (
      <Teaching
        petName={petName}
        knows={known?.knows ?? 0}
        isThere={isThere}
        wasRight={mine?.last?.right ?? null}
        onPraise={say}
        onClose={() => setSession(null)}
      />
    ) : undefined,
  }
}
