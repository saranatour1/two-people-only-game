import { useMutation } from 'convex/react'
import { lazy, useEffect, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import { HOLD_AGAIN_MS } from '../../../../convex/lib/care'
import { findItem } from '../../../../convex/lib/catalog'
import { findPetLook } from '../../../../convex/lib/petLooks'
import {
  NEXT_TREAT_AFTER_MS,
  tubeHeldOutAt,
} from '../../../../convex/lib/treats'
import { useHome } from '../../use-home'
import { useNow } from '../../use-now'
import { FLAT_EITHER_WAY } from '../../world/levels'
import { flavourOf } from '../../world/items'
import { petRadius } from '../../world/pet-places'
import type { Scene } from '../../world/pet-places'
import { petSpot } from '../../world/pet-spot'
import { catSpot, standAt, walker } from '../../world/walker'
import { useWash } from '../bath/use-bath'
import { comeTo } from '../care/come'
import { hand, setFeels } from '../care/hand'
import { floorWith } from '../care/kneel'
import type { Additions, FeatureGame } from '../feature'
import { NOSE_TO_YOU_M, sideOf, viewFrom } from './places'
import { Squeezing } from './squeezing'
import { tube } from './tube'

const Treat = lazy(() => import('./scene'))
const CloseUp = lazy(() => import('../care/close-up'))

/** It smells a tube from further away than it lets you reach for it, in metres. */
const SMELLS_TUBE_WITHIN_M = 2.6
const THERE = 0.12
const NOTE_MS = 6_000

type Offer = { place: Scene; way: number; view: ReturnType<typeof viewFrom> }

export function useTreats(game: FeatureGame | null): Additions | null {
  const care =
    useHome('care', game ? { householdId: game.house._id } : 'skip') ?? null
  const { wash } = useWash(game)
  const now = useNow()
  const offer = useMutation(api.treats.offer)
  const withdraw = useMutation(api.treats.withdraw)
  const finish = useMutation(api.treats.finish)
  const [offered, setOffered] = useState<Offer | null>(null)
  const [isThere, setThere] = useState(false)
  const [note, setNote] = useState<string | null>(null)

  const { place, petAt, carrying, partner, house, me } = game ?? {}
  const inFlat = place === 'flat'
  const petIsHere = inFlat && (petAt === null || petAt?.at === 'flat')
  const treat = carrying && findItem(carrying)
  const itemId = treat && treat.kind === 'treat' ? treat.id : null
  const cross = (care?.crossUntil ?? 0) > now
  const canHave = petIsHere && itemId !== null && !cross && !wash
  const holds = offered !== null && canHave && !game?.isOpen

  // Something else came up, such as a shift, or a hand it did not like.
  useEffect(() => {
    if (offered && !holds) setOffered(null)
  }, [offered, holds])

  const scene = holds ? offered.place : null
  const latest = useRef(game)
  latest.current = game
  useEffect(() => {
    if (!scene || !itemId) return
    const { x, z, turn } = scene
    const again = setInterval(() => {
      // The other one got there first, or it was called away.
      offer({ itemId, x, z, turn }).catch(() => setOffered(null))
    }, HOLD_AGAIN_MS)
    latest.current?.pose('treat')
    return () => {
      clearInterval(again)
      latest.current?.pose(null)
      void withdraw().catch(() => undefined)
    }
  }, [scene, itemId, offer, withdraw])

  // What the pet, the hands and the scene see of it, on both screens.
  const held = care && tubeHeldOutAt({ tube: care.tube ?? undefined }, now)
  // Your own hand does not wait for the server.
  const whose = scene
    ? 'own'
    : held && inFlat && held.by !== me?._id
      ? 'partner'
      : null
  const since = whose === 'partner' ? held?.since : null
  const gesture = partner?.spot?.place === 'flat' && partner.spot.gesture?.id
  useEffect(() => {
    tube.left = 1
  }, [since, scene])
  useEffect(() => {
    tube.whose = whose
    if (whose === 'partner') tube.squeezes = gesture === 'squeeze'
    if (!whose) return
    const { doing } = hand
    doing[whose] = { ...doing[whose], tube: true }
    return () => {
      doing[whose] = { ...doing[whose], tube: false }
      Object.assign(tube, { whose: null, squeezes: false, isThere: false })
    }
  }, [whose, gesture])
  useEffect(() => {
    if (!scene) return setThere(false)
    // Nobody has to see what it wishes for, over your head.
    setFeels({ isClose: true })
    const timer = setInterval(
      () =>
        setThere(Math.hypot(catSpot.x - scene.x, catSpot.z - scene.z) < THERE),
      200,
    )
    return () => {
      clearInterval(timer)
      setFeels({ isClose: false })
    }
  }, [scene])

  useEffect(() => {
    if (!note) return
    const timer = setTimeout(() => setNote(null), NOTE_MS)
    return () => clearTimeout(timer)
  }, [note])

  if (!game || !house) return null
  const { petName, look } = house
  const { species } = findPetLook(look)

  const holdOut = () =>
    void game.run(async () => {
      if (!itemId) return
      const { petTraits } = await import('../../world/pet-body')
      const { climbs, reach, top, box } = petTraits(look)
      const level = house.floorBox ? floorWith(box) : FLAT_EITHER_WAY
      const there = comeTo(level, walker, {
        radius: petRadius(climbs),
        reach: reach + NOSE_TO_YOU_M,
      })
      const { x, z, turn } = there
      await offer({ itemId, x, z, turn })
      standAt({
        x: walker.x,
        z: walker.z,
        turn: Math.atan2(x - walker.x, z - walker.z),
      })
      const way = sideOf(level, there, reach)
      const view = viewFrom(there, way, { reach, top })
      setOffered({ place: there, way, view })
    })

  const onEmpty = () => {
    if (!itemId) return
    void game.run(async () => {
      await finish({ itemId })
      setOffered(null)
      latest.current?.carry(null)
      setNote(
        species === 'dog'
          ? `${petName} finished that in three licks, and would like to see the others.`
          : `${petName} licked it empty, and likes you a little more. For now.`,
      )
    })
  }

  const hasHad = now - (care?.treatedAt ?? -Infinity) < NEXT_TREAT_AFTER_MS
  return {
    spots:
      canHave && !holds && !game.seat
        ? [
            petSpot(petName, {
              id: 'treat',
              label: hasHad
                ? `${petName} has just had one`
                : 'Hold out the tube',
              off: hasHad,
              reach: SMELLS_TUBE_WITHIN_M,
              run: holdOut,
            }),
          ]
        : [],
    scenes: inFlat
      ? {
          flat: (
            <>
              <Treat
                species={species}
                flavours={{
                  own: flavourOf(carrying),
                  partner: flavourOf(partner?.spot?.carrying),
                }}
                way={scene && offered ? offered.way : null}
                onEmpty={onEmpty}
              />
              {holds && <CloseUp view={offered.view} />}
            </>
          ),
        }
      : undefined,
    notice: note,
    sheet: holds ? (
      <Squeezing
        petName={petName}
        isThere={isThere}
        onSqueeze={(squeezes) => {
          tube.squeezes = squeezes
          game.pose(squeezes ? 'squeeze' : 'treat')
        }}
        onClose={() => setOffered(null)}
      />
    ) : undefined,
  }
}
