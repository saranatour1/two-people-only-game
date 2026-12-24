import { v } from 'convex/values'
import type { Infer } from 'convex/values'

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
  v.literal('hands'),
  v.literal('coin'),
  v.literal('dice'),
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
  picks: v.record(v.id('users'), v.string()),
  again: v.optional(v.boolean()),
})
export type Round = Infer<typeof roundValidator>

export const resultValidator = v.object({
  id: v.string(),
  job: jobValidator,
  way: wayValidator,
  by: v.id('users'),
  at: v.number(),
  picks: v.record(v.id('users'), v.string()),
  landed: v.optional(v.string()),
  loser: v.optional(v.id('users')),
})
export type Result = Infer<typeof resultValidator>

export const debtValidator = v.object({
  job: jobValidator,
  way: wayValidator,
  who: v.id('users'),
  at: v.number(),
})
export type Debt = Infer<typeof debtValidator>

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

export const isTurnOf = (
  round: Pick<Round, 'way' | 'by'> & { picked: boolean },
  player: UserId,
) => !round.picked && choicesFor(round, player).length > 0

const oneOf = (many: number, random: () => number) =>
  Math.min(many - 1, Math.floor(random() * many))

export const pickToStore = (pick: string, random: () => number) =>
  pick === ROLL ? String(oneOf(SIDES, random) + 1) : pick

const winsOver = (one: string, other: string) =>
  (HANDS.findIndex((hand) => hand === one) -
    HANDS.findIndex((hand) => hand === other) +
    HANDS.length) %
    HANDS.length ===
  1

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

export function canBeSettled(
  job: Job,
  flat: {
    hasPet: boolean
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

export const HOW_IT_WAS_LOST: Record<Way, string> = {
  hands: 'lost at rock paper scissors',
  coin: 'lost the coin toss',
  dice: 'rolled the lower number',
  guess: 'lost at two fists',
}
