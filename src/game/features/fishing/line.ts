import {
  CATCHES,
  SHORTEST_CAST_M,
  catchOf,
  castTo,
  kindOf,
  outsideAt,
  SEASONS,
} from '../../../../convex/lib/fishing.ts'
import type {
  Cast,
  Catch,
  Pace,
  TackleId,
  Water,
} from '../../../../convex/lib/fishing.ts'
import { timeAtHome } from '../../clock.ts'
import { seasonAt } from '../../../../convex/lib/weather.ts'

export type Phase =
  | { is: 'ready' }
  | { is: 'swing'; time: number; power: number }
  | { is: 'fly'; time: number; far: number }
  | { is: 'wait'; time: number }
  | { is: 'bite'; left: number }
  | {
      is: 'fight'
      time: number
      far: number
      strain: number
      slack: number
      left: number
      runs: boolean
      spin: number
      clean: boolean
    }
  | { is: 'landed' }

export type Miss = 'early' | 'nibble' | 'late' | 'snap' | 'slack'

export type Line = {
  phase: Phase
  held: boolean
  cast: Cast | null
  caught: Catch | null
  bites: number
  nibbles: ReadonlyArray<number>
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

const FULL_SWING_S = 0.95
const FLIGHT_S = { least: 0.45, each: 0.035 }
export const flightTime = (far: number) => FLIGHT_S.least + far * FLIGHT_S.each
const BITE_AFTER_S = { least: 3.5, most: 12 }
const WAIT_TIMES_WITH_WORMS = 0.5
export const NIBBLE_S = 0.45
const UNDER = { weak: 1.7, strong: 1.05 }

export const CLEAN_STRIKE_WITHIN_S = 0.5
const CLEAN_STRIKE_WITH_FLASK_S = 0.8
const HALF_TIRED = 0.55

const REEL_SPEED = 2.6
const TAKES = 1.5
const REEL_SPINS_UP_S = { up: 1.6, down: 0.35 }
const REEL_BEFORE_FULL_SPEED = {
  speed: [0.75, 1.4],
  strain: [0.85, 1.3],
} as const
const BETTER_REEL_TIMES = 1.5
const CARBON_ROD = 0.68
const GOLDEN_ROD = 0.45
const NET_SAVES = { reaches: 4.5, strain: 0.45 }
const BELL_GIVES_EXTRA_S = 0.6
const PACES: Record<Pace, { beat: number; takes: number; comes: number }> = {
  slow: { beat: 0.6, takes: 0.6, comes: 0.85 },
  steady: { beat: 1, takes: 1, comes: 1 },
  quick: { beat: 1.7, takes: 1.8, comes: 1.2 },
}
const STRAINS = { reeling: 0.17, weight: 0.2, running: 0.36 }
const EASES = 0.6
export const SLACK_LOSES_FISH_S = 2.4
const SLACK_LOSES_FISH_ON_CIRCLE_HOOK_S = 4.5
const FISH_TIRES_PER_S = { strong: 0.045, weak: 0.25 }
export const LANDED_WITHIN_M = 1.6
const MAX_BEYOND_CAST_M = 3

export function press(line: Line): void {
  line.held = true
  const { phase } = line
  if (phase.is === 'ready') {
    line.miss = null
    line.phase = { is: 'swing', time: 0, power: 0 }
  } else if (phase.is === 'bite') {
    const { far } = lying(line)
    const clean =
      underFor(line) - phase.left <=
      (line.tackle.includes('flask')
        ? CLEAN_STRIKE_WITH_FLASK_S
        : CLEAN_STRIKE_WITHIN_S)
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

export type Throw = Omit<Cast, 'power' | 'at' | 'homeTime'> & {
  place: Water
  now: number
}

export function release(
  line: Line,
  { place, now, ...who }: Throw,
  random: () => number,
): void {
  line.held = false
  const { phase } = line
  if (phase.is !== 'swing') return
  const power = Math.round(phase.power * 100) / 100
  const cast = {
    ...who,
    power,
    at: Math.round(now),
    fly: line.tackle.includes('fly'),
    glow: line.tackle.includes('glow'),
    cheese: line.tackle.includes('cheese'),
    map: line.tackle.includes('map'),
    boilies: line.tackle.includes('boilies'),
  }
  line.cast = cast
  line.caught = catchOf({ ...cast, homeTime: timeAtHome(cast.at) })
  const { season, sky } = outsideAt(cast.at)
  line.bites =
    (BITE_AFTER_S.least +
      (BITE_AFTER_S.most - BITE_AFTER_S.least) *
        random() *
        (season.waits ?? 1) *
        (sky.waits ?? 1)) *
    (line.tackle.includes('worms') ? WAIT_TIMES_WITH_WORMS : 1)
  line.nibbles = Array.from(
    { length: Math.floor(random() * 3) },
    () => 1.5 + random() * (line.bites - 3.2),
  ).filter((at) => at > 0.8 && at + 1 < line.bites)
  line.rhythm = random() * 10
  line.phase = { is: 'fly', time: 0, far: castTo(place, power) }
  distances.set(line, castTo(place, power))
}

const distances = new WeakMap<Line, number>()
export const lying = (line: Line) => ({
  far: distances.get(line) ?? SHORTEST_CAST_M,
})

export const isNibble = ({ nibbles }: Line, time: number) =>
  nibbles.some((at) => time >= at && time < at + NIBBLE_S)

function lose(line: Line, miss: Miss) {
  line.miss = miss
  line.phase = { is: 'ready' }
  line.held = false
}

export function again(line: Line) {
  line.phase = { is: 'ready' }
  line.held = false
  line.miss = null
}

export function goOn(line: Line, seconds: number): void {
  const { phase } = line
  switch (phase.is) {
    case 'swing': {
      phase.time += seconds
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
      const holds = line.tackle.includes('hook')
        ? SLACK_LOSES_FISH_ON_CIRCLE_HOOK_S
        : SLACK_LOSES_FISH_S
      if (phase.slack >= holds) return lose(line, 'slack')
      if (phase.far <= LANDED_WITHIN_M) line.phase = { is: 'landed' }
    }
  }
}

const underFor = (line: Line) =>
  UNDER.weak +
  (UNDER.strong - UNDER.weak) * pullOf(line) +
  (line.tackle.includes('bell') ? BELL_GIVES_EXTRA_S : 0)

const strengthOf = ({ tackle }: Line) =>
  tackle.includes('gold') ? GOLDEN_ROD : tackle.includes('rod') ? CARBON_ROD : 1

export const paceOf = ({ caught }: Line): Pace =>
  (caught && kindOf(caught.kind).pace) ?? 'steady'

const pullOf = ({ caught, cast }: Line) => {
  if (!caught || !cast) return 0
  const { cm, pull } = CATCHES[caught.kind]
  const [least, most] = cm
  const share = most > least ? (caught.cm - least) / (most - least) : 0.5
  const warm = SEASONS[seasonAt(cast.at)].pull ?? 1
  return Math.min(1, pull * (0.7 + 0.5 * share) * warm)
}
