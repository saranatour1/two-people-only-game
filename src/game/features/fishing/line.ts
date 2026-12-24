import {
  CATCHES,
  SHORTEST_CAST_M,
  catchOf,
  castTo,
  kindOf,
} from '../../../../convex/lib/fishing.ts'
import type {
  Cast,
  Catch,
  Pace,
  TackleId,
  Water,
} from '../../../../convex/lib/fishing.ts'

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
      /** How fast the reel turns, from 0 to 1. It takes a moment. */
      spin: number
      /** You pressed right when it bit. */
      clean: boolean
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
  tackle: ReadonlyArray<TackleId>
}

export const newLine = (tackle: Line['tackle'] = []): Line => ({
  phase: { is: 'ready' },
  held: false,
  cast: null,
  caught: null,
  bites: 0,
  nibbles: [],
  rhythm: 0,
  miss: null,
  tackle,
})

/** Seconds from no swing to a full one. */
const FULL_SWING_S = 0.95
/** Seconds in the air, for the shortest cast and for every metre. */
const FLIGHT_S = { least: 0.45, each: 0.035 }
export const flightTime = (far: number) => FLIGHT_S.least + far * FLIGHT_S.each
/** Seconds until something bites. */
const BITE_AFTER_S = { least: 3.5, most: 12 }
/** The worms halve that. */
const WAIT_TIMES_WITH_WORMS = 0.5
/** Seconds that a nibble shows, and that the float stays under. */
export const NIBBLE_S = 0.45
const UNDER = { weak: 1.7, strong: 1.05 }

/** Whoever strikes this soon hooks it well, and has half the work. */
export const CLEAN_STRIKE_WITHIN_S = 0.5
const HALF_TIRED = 0.55

/** Metres a second that you reel in, and that it takes back. */
const REEL_SPEED = 2.6
const TAKES = 1.5
/** Seconds until the reel turns at full speed, and until it stands still. */
const REEL_SPINS_UP_S = { up: 1.6, down: 0.35 }
/** How much slower it is before that, and how much kinder to the line. */
const REEL_BEFORE_FULL_SPEED = {
  speed: [0.75, 1.4],
  strain: [0.85, 1.3],
} as const
/** With the better reel, and with the better rod. */
const BETTER_REEL_TIMES = 1.5
const CARBON_ROD = 0.68
const GOLDEN_ROD = 0.45
/** The net saves the last metres, and how much of the strain there. */
const NET_SAVES = { reaches: 4.5, strain: 0.45 }
/** How many seconds more the bell gives you to strike. */
const BELL_GIVES_EXTRA_S = 0.6
/** How often each kind of fish pulls, how far it gets, and how fast it comes in. */
const PACES: Record<Pace, { beat: number; takes: number; comes: number }> = {
  slow: { beat: 0.6, takes: 0.6, comes: 0.85 },
  steady: { beat: 1, takes: 1, comes: 1 },
  quick: { beat: 1.7, takes: 1.8, comes: 1.2 },
}
/** What a second does to the line. */
const STRAINS = { reeling: 0.17, weight: 0.2, running: 0.36 }
const EASES = 0.6
/** Seconds of a slack line until the hook falls out. */
export const SLACK_LOSES_FISH_S = 2.4
/** What a second on the line costs the strongest and the weakest of them. */
const FISH_TIRES_PER_S = { strong: 0.045, weak: 0.25 }
/** This close, it is yours. */
export const LANDED_WITHIN_M = 1.6
/** No fish gets further out than this, in metres beyond the cast. */
const MAX_BEYOND_CAST_M = 3

/** The key goes down. Says whether that ended something. */
export function press(line: Line): void {
  line.held = true
  const { phase } = line
  if (phase.is === 'ready') {
    line.miss = null
    line.phase = { is: 'swing', time: 0, power: 0 }
  } else if (phase.is === 'bite') {
    const { far } = lying(line)
    const clean = underFor(line) - phase.left <= CLEAN_STRIKE_WITHIN_S
    line.phase = {
      is: 'fight',
      time: 0,
      far,
      strain: 0.3,
      slack: 0,
      left: clean ? HALF_TIRED : 1,
      runs: false,
      spin: 0,
      clean,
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
  const cast = {
    ...who,
    power,
    at: Math.round(now),
    fly: line.tackle.includes('fly'),
    glow: line.tackle.includes('glow'),
  }
  line.cast = cast
  line.caught = catchOf(cast)
  line.bites =
    (BITE_AFTER_S.least + (BITE_AFTER_S.most - BITE_AFTER_S.least) * random()) *
    (line.tackle.includes('worms') ? WAIT_TIMES_WITH_WORMS : 1)
  // Never right before it bites, or nobody could tell them apart.
  line.nibbles = Array.from(
    { length: Math.floor(random() * 3) },
    () => 1.5 + random() * (line.bites - 3.2),
  ).filter((at) => at > 0.8 && at + 1 < line.bites)
  line.rhythm = random() * 10
  line.phase = { is: 'fly', time: 0, far: castTo(place, power) }
  distances.set(line, castTo(place, power))
}

/** How far out each line was cast. */
const distances = new WeakMap<Line, number>()
export const lying = (line: Line) => ({
  far: distances.get(line) ?? SHORTEST_CAST_M,
})

export const isNibble = ({ nibbles }: Line, time: number) =>
  nibbles.some((at) => time >= at && time < at + NIBBLE_S)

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
      const round = (phase.time / FULL_SWING_S) % 2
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
          left: underFor(line),
        }
      return
    case 'bite':
      phase.left -= seconds
      if (phase.left <= 0) lose(line, 'late')
      return
    case 'fight': {
      const pull = pullOf(line)
      const { beat: often, takes, comes } = PACES[paceOf(line)]
      phase.time += seconds
      phase.spin = Math.min(
        1,
        Math.max(
          0,
          phase.spin +
            (line.held
              ? seconds / REEL_SPINS_UP_S.up
              : -seconds / REEL_SPINS_UP_S.down),
        ),
      )
      const turning = ([least, most]: readonly [number, number]) =>
        least + (most - least) * phase.spin
      // Every fish has a rhythm, and a tired one gives up more often.
      const beat =
        Math.sin(phase.time * 1.9 * often + line.rhythm) +
        0.6 * Math.sin(phase.time * 3.1 * often + line.rhythm * 2.3)
      phase.runs = phase.time > 0.6 && beat > 0.55 + 0.7 * (1 - phase.left)
      const force = pull * (0.35 + 0.65 * phase.left)
      phase.left = Math.max(
        0,
        phase.left -
          seconds *
            (FISH_TIRES_PER_S.weak +
              (FISH_TIRES_PER_S.strong - FISH_TIRES_PER_S.weak) * pull) *
            (line.held ? 1.5 : 1),
      )
      if (line.held) {
        phase.strain +=
          seconds *
          strengthOf(line) *
          (line.tackle.includes('net') && phase.far < NET_SAVES.reaches
            ? NET_SAVES.strain
            : 1) *
          turning(REEL_BEFORE_FULL_SPEED.strain) *
          (STRAINS.reeling * (0.35 + force) +
            STRAINS.weight * force +
            (phase.runs ? STRAINS.running * (0.4 + force) : 0))
        phase.far -=
          seconds *
          REEL_SPEED *
          (line.tackle.includes('reel') ? BETTER_REEL_TIMES : 1) *
          turning(REEL_BEFORE_FULL_SPEED.speed) *
          comes *
          (phase.runs ? 0.15 : 1 - 0.55 * force)
      } else {
        phase.strain -= seconds * EASES
        phase.far += seconds * TAKES * takes * force * (phase.runs ? 1.6 : 0.35)
      }
      phase.far = Math.min(phase.far, lying(line).far + MAX_BEYOND_CAST_M)
      if (phase.strain >= 1) return lose(line, 'snap')
      phase.strain = Math.max(0, phase.strain)
      phase.slack = phase.strain > 0 ? 0 : phase.slack + seconds
      if (phase.slack >= SLACK_LOSES_FISH_S) return lose(line, 'slack')
      if (phase.far <= LANDED_WITHIN_M) line.phase = { is: 'landed' }
    }
  }
}

/** How long the float stays under. */
const underFor = (line: Line) =>
  UNDER.weak +
  (UNDER.strong - UNDER.weak) * pullOf(line) +
  (line.tackle.includes('bell') ? BELL_GIVES_EXTRA_S : 0)

/** What the rod leaves of the strain. */
const strengthOf = ({ tackle }: Line) =>
  tackle.includes('gold') ? GOLDEN_ROD : tackle.includes('rod') ? CARBON_ROD : 1

export const paceOf = ({ caught }: Line): Pace =>
  (caught && kindOf(caught.kind).pace) ?? 'steady'

const pullOf = ({ caught }: Line) => {
  if (!caught) return 0
  const { cm, pull } = CATCHES[caught.kind]
  const [least, most] = cm
  // A small pike is no monster yet.
  const share = most > least ? (caught.cm - least) / (most - least) : 0.5
  return Math.min(1, pull * (0.7 + 0.5 * share))
}
