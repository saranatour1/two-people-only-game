import { useMutation } from 'convex/react'
import { lazy, useEffect, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import { stepOf, washAt } from '../../../../convex/lib/bath'
import type { Tool } from '../../../../convex/lib/bath'
import { findPetLook } from '../../../../convex/lib/petLooks'
import { serverNow } from '../../clock'
import { useNow } from '../../use-now'
import { TUB } from '../../world/levels'
import { petSpot } from '../../world/pet-spot'
import type { Spot } from '../../world/spot'
import { catSpot, mover, walker } from '../../world/walker'
import { hand } from '../care/hand'
import type { Additions, FeatureGame } from '../feature'
import { stubToe } from '../moves/movement'
import { CRIES_S, bath, racingFor } from './pet'
import {
  TOWEL_THICKNESS_M,
  SHOWER_ABOVE_FUR_M,
  RUB_LENGTH_M,
  WASHING_VIEW,
} from './places'
import { Slashes } from './slashes'
import { lather, protest, shakeOff, shower, slash, splash } from './sounds'
import { Washing } from './washing'
import type { Outcome } from './washing'
import { useHome } from '../../use-home'

const BathScene = lazy(() => import('./scene'))
const CloseUp = lazy(() => import('../care/close-up'))

/** Something the server says happened this long ago is still news. */
const STILL_NEWS_MS = 4_000
/** How long you see that, and read about it. */
const SLASHES_SHOWN_MS = 900
const NOTE_MS = 6_000
/** It has run into you when it is this close, in metres. */
const RUNS_INTO_YOU_M = 0.42
const LOOKS_EVERY_MS = 60
/** Nobody has to dodge what they are still holding. */
const HEAD_START_SECONDS = 1.2
/** How long the partner's hand keeps the tool it had. */
const PARTNER_HOLDS_TOOL_MS = 2_600
/** How loud the pet is from across the flat. */
const PET_VOLUME = 0.8

/** The wash that is going on, for features that want something else of the pet. */
export function useWash(game: FeatureGame | null) {
  const state =
    useHome('bath', game ? { householdId: game.house._id } : 'skip') ?? null
  const now = useNow()
  const { petAt } = game ?? {}
  // It may be over because the pet has gone somewhere without it.
  const isHere = petAt === null || petAt?.at === 'flat'
  return { state, wash: isHere ? washAt(state ?? undefined, now) : null }
}

export function useBath(game: FeatureGame | null): Additions | null {
  const { state, wash } = useWash(game)
  bath.state = wash || !state ? state : { ...state, now: undefined }
  const now = useNow()
  const start = useMutation(api.bath.start)
  const fetch = useMutation(api.bath.fetch)
  const bump = useMutation(api.bath.bump)
  const [washing, setWashing] = useState(false)
  const [tool, setTool] = useState<Tool>('shower')
  const [note, setNote] = useState<string | null>(null)
  const [slashed, setSlashed] = useState(false)

  const petName = game?.house.petName ?? ''
  const species = game ? findPetLook(game.house.look).species : 'cat'
  const inFlat = game?.place === 'flat'
  const isIn = wash !== null && !wash.out
  const shows = washing && isIn && inFlat && !game.carrying
  // It jumped out, it is done, or something else came up, such as a shift.
  useEffect(() => {
    if (washing && wash && !shows) setWashing(false)
  }, [washing, wash, shows])
  // Nor does the next bath open by itself.
  const isGone = state !== null && wash === null
  useEffect(() => {
    if (!isGone) return () => setWashing(false)
  }, [isGone])
  useEffect(() => {
    if (!note) return
    const timer = setTimeout(() => setNote(null), NOTE_MS)
    return () => clearTimeout(timer)
  }, [note])

  // The other pair of hands.
  const partnerId = game?.partner?.id
  const partner = partnerId ? state?.hands?.[partnerId] : undefined
  useEffect(() => {
    if (!partner || !inFlat || serverNow() - partner.at > STILL_NEWS_MS) return
    hand.doing.partner = {
      stroke: { place: partner.place, at: performance.now() },
      over: partner.tool === 'shower' ? SHOWER_ABOVE_FUR_M : 0,
      rubs: RUB_LENGTH_M[partner.tool],
      cloth: partner.tool === 'towel' ? TOWEL_THICKNESS_M : 0,
    }
    if (partner.tool === 'shower') shower()
    if (partner.tool === 'shampoo') lather()
    const timer = setTimeout(
      () => (hand.doing.partner = { stroke: null }),
      PARTNER_HOLDS_TOOL_MS,
    )
    return () => clearTimeout(timer)
  }, [partner?.at, inFlat])

  // Out it goes.
  const panicAt = state?.panic?.at
  const isOut = wash?.out === true
  useEffect(() => {
    if (!isOut || panicAt === undefined) return
    if (serverNow() - panicAt > STILL_NEWS_MS) return
    if (inFlat) splash()
    setNote(`${petName} has had enough of water. Keep out of the way.`)
  }, [isOut, panicAt])
  const isRacing = isOut && racingFor() !== null
  useEffect(() => {
    if (!isRacing || !inFlat) return
    const cry = () => {
      if (racingFor() !== null) protest(species, PET_VOLUME)
    }
    cry()
    const timer = setInterval(cry, CRIES_S.every * 1_000)
    return () => clearInterval(timer)
  }, [isRacing, inFlat, species])
  const bumped = state?.bumped ?? true
  useEffect(() => {
    if (!isRacing || !inFlat || bumped) return
    const timer = setInterval(() => {
      if ((racingFor() ?? 0) < HEAD_START_SECONDS || catSpot.y > 0.3) return
      if (
        Math.hypot(catSpot.x - walker.x, catSpot.z - walker.z) > RUNS_INTO_YOU_M
      )
        return
      clearInterval(timer)
      void bump().catch(() => undefined)
    }, LOOKS_EVERY_MS)
    return () => clearInterval(timer)
  }, [isRacing, inFlat, bumped, bump])

  // Rinsed, or back from a run: off with the water.
  const step = wash && !wash.out ? stepOf(wash) : null
  const before = useRef(step)
  useEffect(() => {
    const was = before.current
    before.current = step
    if (was !== 'rinse' || step !== 'dry') return
    bath.shookAt = serverNow() + 500
    if (inFlat) setTimeout(shakeOff, 500)
  }, [step, inFlat])

  // Claws.
  const scratch = state?.scratch
  useEffect(() => {
    if (!scratch || serverNow() - scratch.at > STILL_NEWS_MS) return
    if (inFlat) slash()
    if (scratch.who !== game?.me._id) return
    setNote(
      `${petName} scratched you, and it is bleeding. One more could kill you.`,
    )
    stubToe(mover)
    setSlashed(true)
    const timer = setTimeout(() => setSlashed(false), SLASHES_SHOWN_MS)
    return () => clearTimeout(timer)
  }, [scratch?.at])

  if (!game) return null
  const onOutcome = (outcome: Outcome) => {
    if (outcome !== 'done') return
    setNote(
      `${petName} is clean, and very pleased about it. Or at least clean.`,
    )
    setWashing(false)
  }
  const open = () => {
    setTool('shower')
    setWashing(true)
  }
  const partnerTool =
    partner && now - partner.at < PARTNER_HOLDS_TOOL_MS ? partner.tool : null
  bath.tools = { own: shows ? tool : null, partner: partnerTool }
  return {
    spots: inFlat && !game.carrying ? spots() : [],
    scenes: inFlat
      ? {
          flat: (
            <>
              <BathScene tools={bath.tools} />
              {shows && <CloseUp view={WASHING_VIEW} />}
            </>
          ),
        }
      : undefined,
    sheet:
      shows && !game.isOpen ? (
        <Washing
          game={game}
          wash={wash}
          tool={tool}
          onTool={setTool}
          onOutcome={onOutcome}
          onClose={() => setWashing(false)}
        />
      ) : undefined,
    call: slashed ? <Slashes /> : undefined,
    notice: note,
  }

  function spots(): Array<Spot> {
    const { petAt, run } = game!
    if (petAt && petAt.at !== 'flat') return []
    if (wash?.out)
      return isRacing
        ? []
        : [
            petSpot(petName, {
              id: 'bath-back',
              label: 'Carry back to the bath',
              run: () => void run(() => fetch()),
            }),
          ]
    return [
      {
        id: 'bath',
        x: TUB.x,
        z: TUB.z,
        y: 1.05,
        reach: 1.55,
        // From any side of it.
        away: ({ x, z }) =>
          Math.hypot(
            Math.max(0, Math.abs(x - TUB.x) - TUB.w / 2),
            Math.max(0, Math.abs(z - TUB.z) - TUB.d / 2),
          ),
        name: 'Bathtub',
        label: wash ? `Wash ${petName}` : `Bathe ${petName}`,
        run: async () => {
          if (wash || (await run(() => start()))) open()
        },
      },
    ]
  }
}
