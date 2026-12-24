import { v } from 'convex/values'
import type { Infer } from 'convex/values'

/**
 * Who has to do it: two people, one job, and a way to settle it that nobody can
 * argue with. Whoever loses has the job until it is done.
 */

export const jobValidator = v.union(
  v.literal('feed'),
  v.literal('bath'),
  v.literal('cook'),
  v.literal('dishes'),
  v.literal('trash'),
)
export type Job = Infer<typeof jobValidator>
export const JOBS: ReadonlyArray<Job> = [
  'feed',
  'dishes',
  'trash',
  'cook',
  'bath',
]

export const wayValidator = v.union(
  /** Rock, paper, scissors. */
  v.literal('hands'),
  v.literal('coin'),
  v.literal('dice'),
  /** One hides a treat in a hand, and the other one says which. */
  v.literal('guess'),
)
export type Way = Infer<typeof wayValidator>
export const WAYS: ReadonlyArray<Way> = ['hands', 'coin', 'dice', 'guess']

type UserId = Round['by']

const roundValidator = v.object({
  id: v.string(),
  job: jobValidator,
  way: wayValidator,
  by: v.id('users'),
  at: v.number(),
  // Secret until both have picked. Never return this from a public query.
  picks: v.record(v.id('users'), v.string()),
  /** The one before was a tie. */
  again: v.optional(v.boolean()),
})
export type Round = Infer<typeof roundValidator>

/** A round that is over, for both browsers to act out. */
export const resultValidator = v.object({
  id: v.string(),
  job: jobValidator,
  way: wayValidator,
  by: v.id('users'),
  at: v.number(),
  picks: v.record(v.id('users'), v.string()),
  /** How the coin landed. */
  landed: v.optional(v.string()),
  /** Nobody after a tie. */
  loser: v.optional(v.id('users')),
})
export type Result = Infer<typeof resultValidator>

/** A job that somebody has lost, and how. */
export const debtValidator = v.object({
  job: jobValidator,
  way: wayValidator,
  who: v.id('users'),
  at: v.number(),
})
export type Debt = Infer<typeof debtValidator>

/** What a flat stores for this. Every field must be optional. */
export const home = v.object({
  round: v.optional(roundValidator),
  last: v.optional(resultValidator),
  owes: v.optional(v.array(debtValidator)),
})
export type Settle = Infer<typeof home>

const HANDS = ['rock', 'paper', 'scissors'] as const
const COIN = ['heads', 'tails'] as const
const FISTS = ['left', 'right'] as const
export const ROLL = 'roll'
const SIDES = 6

/** What a player can pick. Whoever tosses the coin leaves the call to the other. */
export function choicesFor(
  { way, by }: Pick<Round, 'way' | 'by'>,
  player: UserId,
): ReadonlyArray<string> {
  switch (way) {
    case 'hands':
      return HANDS
    case 'coin':
      return player === by ? [] : COIN
    case 'dice':
      return [ROLL]
    case 'guess':
      return FISTS
  }
}

/** Whether a round waits for this player to pick something. */
export const isTurnOf = (
  round: Pick<Round, 'way' | 'by'> & { picked: boolean },
  player: UserId,
) => !round.picked && choicesFor(round, player).length > 0

const oneOf = (many: number, random: () => number) =>
  Math.min(many - 1, Math.floor(random() * many))

/** A pick as it is stored: the die is rolled right away, under its cup. */
export const pickToStore = (pick: string, random: () => number) =>
  pick === ROLL ? String(oneOf(SIDES, random) + 1) : pick

/** Each one beats the one before it, and rock beats the last. */
const winsOver = (one: string, other: string) =>
  (HANDS.findIndex((hand) => hand === one) -
    HANDS.findIndex((hand) => hand === other) +
    HANDS.length) %
    HANDS.length ===
  1

/** How a round ends. Null while somebody still has to pick. */
export function outcomeOfRound(
  round: Round,
  other: UserId,
  random: () => number,
): Pick<Result, 'landed' | 'loser'> | null {
  const { way, by, picks } = round
  if ([by, other].some((id) => choicesFor(round, id).length && !picks[id]))
    return null
  const [first, second] = [picks[by], picks[other]]
  switch (way) {
    case 'hands':
      if (first === second) return {}
      return { loser: winsOver(first, second) ? other : by }
    case 'coin': {
      const landed = COIN[oneOf(COIN.length, random)]
      return { landed, loser: second === landed ? by : other }
    }
    case 'dice':
      if (first === second) return {}
      return { loser: Number(first) < Number(second) ? by : other }
    case 'guess':
      return { loser: first === second ? by : other }
  }
}

/** A round as one of the two may see it: that the other has picked, and not what. */
export const roundAsSeenBy = (
  { id, job, way, by, again = false, picks }: Round,
  userId: UserId,
) => ({
  id,
  job,
  way,
  by,
  again,
  picked: picks[userId] !== undefined,
  theyPicked: Object.keys(picks).some((who) => who !== userId),
})

/** The flat once a job is done, by whoever did it. Null when it changes nothing. */
export function withoutJob(settle: Settle | undefined, job: Job) {
  const { round, owes = [] } = settle ?? {}
  const left = owes.filter((debt) => debt.job !== job)
  if (round?.job !== job && left.length === owes.length) return null
  return {
    ...settle,
    round: round?.job === job ? undefined : round,
    owes: left,
  }
}

/** Leaves out everything about somebody who has moved out since. */
export function onlyResidents(
  { round, last, owes = [] }: Settle,
  residents: ReadonlyArray<UserId>,
) {
  const lives = (id: string) => residents.some((resident) => resident === id)
  return {
    round: round && lives(round.by) ? round : null,
    last:
      last && [last.by, ...Object.keys(last.picks)].every(lives) ? last : null,
    owes: owes.filter(({ who }) => lives(who)),
  }
}

/** Whether there is anything to do about a job at all right now. */
export function canBeSettled(
  job: Job,
  flat: {
    /** The pet is at home, and not in the tub. */
    hasPet: boolean
    /** Somebody has cooked, or is at it. */
    cooked: boolean
    dirty: boolean
    trash: number
  },
): boolean {
  switch (job) {
    case 'feed':
    case 'bath':
      return flat.hasPet
    case 'cook':
      return !flat.cooked
    case 'dishes':
      return flat.dirty
    case 'trash':
      return flat.trash > 0
  }
}

/** What the loser has to do, as in "Anna has to …". */
export function dutyText(job: Job, petName: string): string {
  switch (job) {
    case 'feed':
      return `feed ${petName}`
    case 'bath':
      return `bathe ${petName}`
    case 'cook':
      return 'cook'
    case 'dishes':
      return 'wash up'
    case 'trash':
      return 'take the trash out'
  }
}

/** For the diary: "Anna lost …". */
export const HOW_IT_WAS_LOST: Record<Way, string> = {
  hands: 'lost at rock paper scissors',
  coin: 'lost the coin toss',
  dice: 'rolled the lower number',
  guess: 'lost at two fists',
}
