import type { FunctionReturnType } from 'convex/server'
import type { api } from '../../../../convex/_generated/api'
import {
  SCARED_AT,
  dampAt,
  fearAt,
  isRacing,
  washAt,
} from '../../../../convex/lib/bath'
import { serverNow } from '../../clock'
import type { Level } from '../../world/levels'
import type { PetMotion } from '../../world/pet-body'
import type { Scene } from '../../world/pet-places'
import { trackOf } from './run'
import type { Track } from './run'
import { tubScene } from './places'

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
} = { state: null, shookAt: -Infinity }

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
const TREMBLES = 0.5

const SHAKE_MS = 1_300
/** From 0 to 1 and back, while it shakes. */
export function shakeNow() {
  const share = (serverNow() - bath.shookAt) / SHAKE_MS
  return share > 0 && share < 1 ? Math.sin(share * Math.PI) ** 0.5 : 0
}

/** Seconds between two cries, and how long one takes. */
export const CRY = { every: 1.05, takes: 0.6 }
const cryAt = (seconds: number) => {
  const since = seconds % CRY.every
  return since < CRY.takes ? Math.sin((since / CRY.takes) * Math.PI) : 0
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
  if (!wash.out)
    return {
      scene: tubScene(climbs),
      race: null,
      more: {
        wet,
        soap: wash.foam / 100,
        trembles:
          Math.max(0, (fear - SCARED_AT) / (100 - SCARED_AT)) * TREMBLES,
        // It says so before it leaves.
        cries: fear > 72 ? cryAt(serverNow() / 1_000) * 0.7 : 0,
        hand: fear > 72 ? 'hates' : fear > SCARED_AT ? 'wary' : 'likes',
        feels: fear > SCARED_AT ? 'cross' : undefined,
      },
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
