import type { FunctionReturnType } from 'convex/server'
import type { api } from '../../../../convex/_generated/api'
import {
  FLEES_AT_FEAR,
  LOOKS_SCARED_AT,
  dampAt,
  fearAt,
  isRacing,
  stepOf,
  washAt,
} from '../../../../convex/lib/bath'
import type { Tool, Wash } from '../../../../convex/lib/bath'
import { MathUtils } from 'three'
import { serverNow } from '../../clock'
import type { Level } from '../../world/levels'
import type { PetMotion } from '../../world/pet-body'
import type { Scene } from '../../world/pet-places'
import type { Work } from '../../world/soak'
import { touches } from '../../world/touch'
import type { Whose } from '../../world/touch'
import { TUB } from '../../world/levels'
import { catSpot } from '../../world/walker'
import { trackOf } from './run'
import type { Track } from './run'
import { WATER_HEIGHT_M, tubScene } from './places'

type State = FunctionReturnType<typeof api.bath.current>

/**
 * What the server says about the bath, for the pet and everything around it,
 * which move on every frame. Lives outside React for the same reason as
 * `walker`.
 */
export const bath: {
  state: State
  /** When it last began to shake the water off, by the server's clock. */
  shookAt: number
  /** What each of you has in your hand. */
  tools: Record<Whose, Tool | null>
} = {
  state: null,
  shookAt: -Infinity,
  tools: { own: null, partner: null },
}

/** The wash that is going on. */
export const washNow = () => washAt(bath.state ?? undefined, serverNow())
/** How scared it is, from 0 to 1. */
export const fearNow = () => {
  const wash = washNow()
  return wash ? fearAt(wash.fear, serverNow()) / 100 : 0
}
/** How wet it is, from 0 to 1, also when it was let out like that. */
export const wetNow = () =>
  (washNow()?.wet ?? dampAt(bath.state?.damp, serverNow())) / 100
export const racingFor = () => {
  const { state } = bath
  return state && isRacing(state, serverNow())
    ? (serverNow() - state.panic!.at) / 1_000
    : null
}

/** How much of that trembling is left to see, for a pet you can feel sorry for. */
const TREMBLING_SHOWN = 0.5

const SHAKE_MS = 1_300
/** From 0 to 1 and back, while it shakes. */
export function shakeNow() {
  const share = (serverNow() - bath.shookAt) / SHAKE_MS
  return share > 0 && share < 1 ? Math.sin(share * Math.PI) ** 0.5 : 0
}

/** Seconds between two cries, and how long one takes. */
export const CRIES_S = { every: 1.05, takes: 0.6 }
const cryAt = (seconds: number) => {
  const since = seconds % CRIES_S.every
  return since < CRIES_S.takes ? Math.sin((since / CRIES_S.takes) * Math.PI) : 0
}

/** What a tool does to the coat right now. */
function workOf(tool: Tool | null, wash: Wash): Work | null {
  const step = stepOf(wash)
  if (tool === 'shower') return wash.foam > 0 ? 'rinses' : 'wets'
  if (tool === 'shampoo') return step === 'soap' ? 'foams' : null
  if (tool === 'towel') return step === 'dry' ? 'dries' : null
  return null
}

/** From here on it tries to climb out, before it really goes. */
const WANTS_OUT_AT = 72
/** Seconds from one try to the next, and how long it hangs over the edge. */
const CLIMBS_OUT_S = { every: 4.2, takes: 2.4 }
/** From 0 to 1 and back, while its paws are up there. */
export function leavesNow() {
  const wash = washNow()
  if (!wash || wash.out) return 0
  const fear = fearAt(wash.fear, serverNow())
  if (fear <= WANTS_OUT_AT) return 0
  // Little by little, and it gets hold of the edge only if nobody calms it.
  const sure =
    0.75 + (0.25 * (fear - WANTS_OUT_AT)) / (FLEES_AT_FEAR - WANTS_OUT_AT)
  const share =
    ((serverNow() / 1_000) % CLIMBS_OUT_S.every) / CLIMBS_OUT_S.takes
  return share < 1 ? sure * Math.sin(share * Math.PI) ** 0.7 : 0
}
/** Which way it faces then, and how far it moves over, in metres. */
const OVER_THE_EDGE = {
  small: { turn: 0.3, z: 0.05 },
  big: { turn: 0.95, z: 0.03 },
}

let known: { key: string; track: Track } | null = null
/** Worked out once for each panic. */
export function trackNow(climbs: boolean, floor: Level): Track | null {
  const panic = bath.state?.panic
  if (!panic) return null
  const key = `${panic.at} ${panic.seed} ${climbs}`
  if (known?.key !== key)
    known = { key, track: trackOf(panic.seed, climbs, floor) }
  return known.track
}

/** What a bath does to the pet right now. Null when there is none. */
export function petInBath(
  climbs: boolean,
  floor: Level,
): {
  /** Where it stays, or goes. */
  scene: Scene
  /** Where it is, while nobody can stop it. */
  race: ReturnType<Track['at']> | null
  more: Partial<PetMotion>
} | null {
  const wash = washNow()
  if (!wash) return null
  const fear = fearAt(wash.fear, serverNow())
  const wet = wetNow()
  if (!wash.out) {
    const scene = tubScene(climbs)
    const leaves = leavesNow()
    const over = OVER_THE_EDGE[climbs ? 'small' : 'big']
    const isIn = catSpot.on === 'tub'
    return {
      scene,
      race: null,
      more: {
        wet,
        soap: wash.foam / 100,
        works: (['own', 'partner'] as const).flatMap((whose) => {
          const work = workOf(bath.tools[whose], wash)
          return work ? [{ hand: touches[whose], work }] : []
        }),
        ...(isIn && {
          water: WATER_HEIGHT_M,
          ducks: 0.85 * MathUtils.smoothstep(fear, 20, 65),
          leaves,
          turn: MathUtils.lerp(
            scene.turn,
            over.turn,
            Math.min(1, leaves * 1.6),
          ),
          z: TUB.z + over.z * leaves,
        }),
        trembles:
          Math.max(0, (fear - LOOKS_SCARED_AT) / (100 - LOOKS_SCARED_AT)) *
          TREMBLING_SHOWN,
        // It says so before it leaves.
        cries: fear > WANTS_OUT_AT ? cryAt(serverNow() / 1_000) * 0.7 : 0,
        hand:
          fear > WANTS_OUT_AT
            ? 'hates'
            : fear > LOOKS_SCARED_AT
              ? 'wary'
              : 'likes',
        feels: fear > LOOKS_SCARED_AT ? 'cross' : undefined,
      },
    }
  }
  const track = trackNow(climbs, floor)
  if (!track) return null
  const seconds = racingFor()
  const race =
    seconds !== null && seconds < track.seconds ? track.at(seconds) : null
  return {
    scene: track.end,
    race,
    more: {
      wet,
      soap: wash.foam / 100,
      races: race !== null,
      cries: race ? cryAt(seconds!) * 0.4 : 0,
      // Flat on its belly in its corner, until somebody comes.
      ...(!race && { does: ['Lie'] as const }),
      trembles: race ? 0 : 0.4,
      feels: 'cross',
      hand: race ? undefined : 'wary',
    },
  }
}
