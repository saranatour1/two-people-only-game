import {
  CATCHES,
  NEAREST,
  biting,
  castTo,
} from '../../../../convex/lib/fishing.ts'
import type { Cast, Catch, Water } from '../../../../convex/lib/fishing.ts'

/**
 * One line in the water, from the throw to the fish in your hands. There is one
 * key: hold it to swing the rod back, let go to cast, press it when something
 * bites, and then hold it to reel in and let go before the line snaps.
 */
export type Phase =
  | { is: 'ready' }
  /** The rod goes back, further and less far again for as long as it is held. */
  | { is: 'swing'; time: number; power: number }
  | { is: 'fly'; time: number; far: number }
  | { is: 'wait'; time: number }
  /** The float is under. */
  | { is: 'bite'; left: number }
  | {
      is: 'fight'
      time: number
      /** How far out the fish is, in metres. */
      far: number
      /** From 0 for a slack line to 1, where it snaps. */
      strain: number
      /** Seconds that the line has been slack. */
      slack: number
      /** What is left of its strength, from 0 to 1. */
      left: number
      /** It pulls away right now. */
      runs: boolean
    }
  | { is: 'landed' }

/** Why there is no fish on the line any more. */
export type Miss = 'early' | 'nibble' | 'late' | 'snap' | 'slack'

export type Line = {
  phase: Phase
  /** While the key is down. */
  held: boolean
  /** What it was cast for, and what bites. Null before the first cast. */
  cast: Cast | null
  caught: Catch | null
  /** Seconds in the water until it bites. */
  bites: number
  /** Seconds in the water at which something only tries it. */
  nibbles: ReadonlyArray<number>
  /** When this fish pulls and when it rests, in seconds. */
  rhythm: number
  miss: Miss | null
}

export const newLine = (): Line => ({
  phase: { is: 'ready' },
  held: false,
  cast: null,
  caught: null,
  bites: 0,
  nibbles: [],
  rhythm: 0,
  miss: null,
})

/** Seconds from no swing to a full one. */
const FULL_SWING = 0.95
/** Seconds in the air, for the shortest cast and for every metre. */
const FLIES = { least: 0.45, each: 0.035 }
export const flightTime = (far: number) => FLIES.least + far * FLIES.each
/** Seconds until something bites. */
const WAITS = { least: 3.5, most: 12 }
/** Seconds that a nibble shows, and that the float stays under. */
export const NIBBLE = 0.45
const UNDER = { weak: 1.7, strong: 1.05 }

/** Metres a second that you reel in, and that it takes back. */
const REELS = 2.6
const TAKES = 1.5
/** What a second does to the line. */
const STRAINS = { reeling: 0.17, weight: 0.2, running: 0.36 }
const EASES = 0.6
/** Seconds of a slack line until the hook falls out. */
export const SLACK = 2.4
/** What a second on the line costs the strongest and the weakest of them. */
const TIRES = { strong: 0.045, weak: 0.25 }
/** This close, it is yours. */
export const LANDED = 1.6
/** No fish gets further out than this, in metres beyond the cast. */
const OUTER = 3

/** The key goes down. Says whether that ended something. */
export function press(line: Line): void {
  line.held = true
  const { phase } = line
  if (phase.is === 'ready') {
    line.miss = null
    line.phase = { is: 'swing', time: 0, power: 0 }
  } else if (phase.is === 'bite') {
    const { far } = lying(line)
    line.phase = {
      is: 'fight',
      time: 0,
      far,
      strain: 0.3,
      slack: 0,
      left: 1,
      runs: false,
    }
  } else if (phase.is === 'wait') {
    const { time } = phase
    lose(line, isNibble(line, time) ? 'nibble' : 'early')
  }
}

export type Throw = Omit<Cast, 'power' | 'at'> & { place: Water; now: number }

/** The key comes up. */
export function release(
  line: Line,
  { place, now, ...who }: Throw,
  random: () => number,
): void {
  line.held = false
  const { phase } = line
  if (phase.is !== 'swing') return
  // The server hears this number, and has to come to the same fish.
  const power = Math.round(phase.power * 100) / 100
  const cast = { ...who, power, at: Math.round(now) }
  line.cast = cast
  line.caught = biting(cast)
  line.bites = WAITS.least + (WAITS.most - WAITS.least) * random()
  // Never right before it bites, or nobody could tell them apart.
  line.nibbles = Array.from(
    { length: Math.floor(random() * 3) },
    () => 1.5 + random() * Math.max(0, line.bites - 3.2),
  )
  line.rhythm = random() * 10
  line.phase = { is: 'fly', time: 0, far: castTo(place, power) }
  distances.set(line, castTo(place, power))
}

/** How far out each line was cast. */
const distances = new WeakMap<Line, number>()
export const lying = (line: Line) => ({ far: distances.get(line) ?? NEAREST })

export const isNibble = ({ nibbles }: Line, time: number) =>
  nibbles.some((at) => time >= at && time < at + NIBBLE)

function lose(line: Line, miss: Miss) {
  line.miss = miss
  line.phase = { is: 'ready' }
  // Holding on does not cast again.
  line.held = false
}

/** Back to the start, with the fish in the bucket or in the river. */
export function again(line: Line) {
  line.phase = { is: 'ready' }
  line.held = false
  line.miss = null
}

/** Goes on for a moment. */
export function goOn(line: Line, seconds: number): void {
  const { phase } = line
  switch (phase.is) {
    case 'swing': {
      phase.time += seconds
      // Up, and down again for whoever cannot let go.
      const round = (phase.time / FULL_SWING) % 2
      phase.power = round > 1 ? 2 - round : round
      return
    }
    case 'fly':
      phase.time += seconds
      if (phase.time >= flightTime(phase.far))
        line.phase = { is: 'wait', time: 0 }
      return
    case 'wait':
      phase.time += seconds
      if (phase.time >= line.bites)
        line.phase = {
          is: 'bite',
          left: UNDER.weak + (UNDER.strong - UNDER.weak) * pullOf(line),
        }
      return
    case 'bite':
      phase.left -= seconds
      if (phase.left <= 0) lose(line, 'late')
      return
    case 'fight': {
      const pull = pullOf(line)
      phase.time += seconds
      // Every fish has a rhythm, and a tired one gives up more often.
      const beat =
        Math.sin(phase.time * 1.9 + line.rhythm) +
        0.6 * Math.sin(phase.time * 3.1 + line.rhythm * 2.3)
      phase.runs = phase.time > 0.6 && beat > 0.55 + 0.7 * (1 - phase.left)
      const force = pull * (0.35 + 0.65 * phase.left)
      phase.left = Math.max(
        0,
        phase.left -
          seconds *
            (TIRES.weak + (TIRES.strong - TIRES.weak) * pull) *
            (line.held ? 1.5 : 1),
      )
      if (line.held) {
        phase.strain +=
          seconds *
          (STRAINS.reeling * (0.35 + force) +
            STRAINS.weight * force +
            (phase.runs ? STRAINS.running * (0.4 + force) : 0))
        phase.far -= seconds * REELS * (phase.runs ? 0.15 : 1 - 0.55 * force)
      } else {
        phase.strain -= seconds * EASES
        phase.far += seconds * TAKES * force * (phase.runs ? 1.6 : 0.35)
      }
      phase.far = Math.min(phase.far, lying(line).far + OUTER)
      if (phase.strain >= 1) return lose(line, 'snap')
      phase.strain = Math.max(0, phase.strain)
      phase.slack = phase.strain > 0 ? 0 : phase.slack + seconds
      if (phase.slack >= SLACK) return lose(line, 'slack')
      if (phase.far <= LANDED) line.phase = { is: 'landed' }
    }
  }
}

const pullOf = ({ caught }: Line) => {
  if (!caught) return 0
  const { cm, pull } = CATCHES[caught.kind]
  const [least, most] = cm
  // A small pike is no monster yet.
  const share = most > least ? (caught.cm - least) / (most - least) : 0.5
  return Math.min(1, pull * (0.7 + 0.5 * share))
}
