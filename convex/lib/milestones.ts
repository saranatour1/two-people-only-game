import { v } from 'convex/values'
import type { Collection } from './obsessions.ts'
import { ageOf } from './family.ts'
import type { Family } from './family.ts'
import { FORMS } from './benefits.ts'
import type { Paper } from './benefits.ts'
import { isComplete, obsessionWith } from './obsessions.ts'
import { EGGS, FRIEND } from './people.ts'

/** What a flat stores for milestones. Every field must be optional. */
export const home = v.object({
  /** When each was reached, by id. Shared, like everything else. */
  reached: v.optional(v.record(v.string(), v.number())),
})

/** What a player takes along to their next flat for milestones. */
export const keeps = v.object({
  reached: v.optional(v.record(v.string(), v.number())),
})

/** The part of a flat that milestones look at. */
export type Flat = {
  residents?: ReadonlyArray<string>
  wallet: number
  wasted: number
  learned: ReadonlyArray<string>
  tastes: { lovedFood: string }
  lastReaction?: { kind: string }
  players?: Record<string, { jailUntil?: number }>
  anger?: { scene?: { kind: string } }
  people?: {
    known?: Record<string, Record<string, { likes: number }>>
    eggs?: ReadonlyArray<string>
  }
  obsessions?: { players?: Record<string, { pieces: Collection }> }
  family?: Family
  benefits?: { papers?: Record<string, Paper> }
}
/** The line that was just written in the diary. */
export type Line = { kind: string; money?: number }

type Group = 'Home' | 'Pet' | 'Town' | 'Trouble' | 'Family' | 'Paperwork'
export type Milestone = {
  id: string
  group: Group
  name: string
  /** How it is done. Some would rather not say. */
  how: string
  secret?: true
  reward: number
  isReached: (flat: Flat, line: Line, now: number) => boolean
}

const papersOf = ({ benefits }: Flat) => Object.values(benefits?.papers ?? {})

export const MILESTONES: ReadonlyArray<Milestone> = [
  {
    id: 'two',
    group: 'Home',
    name: 'Two toothbrushes',
    how: 'Move in together',
    reward: 10,
    isReached: ({ residents }) => (residents?.length ?? 0) > 1,
  },
  {
    id: 'wages',
    group: 'Home',
    name: 'Honest work',
    how: 'Bring home the first wages',
    reward: 10,
    isReached: (_, { kind, money }) => kind === 'shift' && (money ?? 0) > 0,
  },
  {
    id: 'thousand',
    group: 'Home',
    name: 'Four digits',
    how: 'Have €1,000 at once',
    reward: 50,
    isReached: ({ wallet }) => wallet >= 1_000,
  },
  {
    id: 'loved',
    group: 'Pet',
    name: 'This is the one',
    how: 'Find the food your pet loves',
    reward: 20,
    isReached: ({ learned, tastes }) => learned.includes(tastes.lovedFood),
  },
  {
    id: 'box',
    group: 'Pet',
    name: 'The box wins',
    how: 'Lose to cardboard',
    reward: 5,
    isReached: ({ lastReaction }) => lastReaction?.kind === 'box',
  },
  {
    id: 'wasted',
    group: 'Pet',
    name: 'It was on offer',
    how: 'Waste €100 on your pet',
    reward: 10,
    isReached: ({ wasted }) => wasted >= 100,
  },
  {
    id: 'ruined',
    group: 'Pet',
    name: 'Patron of the arts',
    how: 'Waste €500 on your pet',
    reward: 40,
    isReached: ({ wasted }) => wasted >= 500,
  },
  {
    id: 'friend',
    group: 'Town',
    name: 'Somebody waved back',
    how: 'Make a friend in town',
    reward: 15,
    isReached: ({ people }) =>
      Object.values(people?.known ?? {}).some((known) =>
        Object.values(known).some(({ likes }) => likes >= FRIEND),
      ),
  },
  {
    id: 'eggs',
    group: 'Town',
    name: 'Nothing gets past you',
    how: `Find all ${EGGS.length} odd little things`,
    reward: 40,
    isReached: ({ people }) =>
      EGGS.every(({ id }) => people?.eggs?.includes(id)),
  },
  {
    id: 'pfand',
    group: 'Town',
    name: 'Eight cents each',
    how: 'Return your empty bottles',
    reward: 5,
    isReached: (_, { kind }) => kind === 'pfand',
  },
  {
    id: 'set',
    group: 'Town',
    name: 'And now?',
    how: 'Complete a collection',
    reward: 40,
    isReached: ({ obsessions }) =>
      Object.values(obsessions?.players ?? {}).some(({ pieces }) =>
        Object.keys(pieces).some((id) => {
          const obsession = obsessionWith(id)
          return obsession !== undefined && isComplete(obsession, pieces)
        }),
      ),
  },
  {
    id: 'sick',
    group: 'Trouble',
    name: 'Cough, cough',
    how: 'Get paid for calling in sick',
    reward: 5,
    isReached: (_, { kind, money }) => kind === 'sick' && (money ?? 0) > 0,
  },
  {
    id: 'hug',
    group: 'Trouble',
    name: 'Fine. Come here.',
    how: 'Make up after a fight',
    reward: 10,
    isReached: ({ anger }, { kind }) =>
      kind === 'anger' &&
      ['hug', 'forgiven'].includes(anger?.scene?.kind ?? ''),
  },
  {
    id: 'jail',
    group: 'Trouble',
    name: 'Room without a view',
    how: 'Go to jail',
    secret: true,
    reward: 5,
    isReached: ({ players }, _, now) =>
      Object.values(players ?? {}).some(({ jailUntil = 0 }) => jailUntil > now),
  },
  {
    id: 'dead',
    group: 'Trouble',
    name: 'Till death',
    how: 'Die together',
    secret: true,
    reward: 5,
    isReached: (_, { kind }) => kind === 'death',
  },
  {
    id: 'engaged',
    group: 'Family',
    name: 'They said yes',
    how: 'Get engaged',
    reward: 10,
    isReached: ({ family }) => Boolean(family?.engaged || family?.married),
  },
  {
    id: 'married',
    group: 'Family',
    name: 'Now it is official',
    how: 'Marry at the registry office',
    reward: 50,
    isReached: ({ family }) => Boolean(family?.married),
  },
  {
    id: 'three',
    group: 'Family',
    name: 'Three and five',
    how: 'Change your tax classes',
    reward: 15,
    isReached: ({ family }) => Boolean(family?.married?.top),
  },
  {
    id: 'child',
    group: 'Family',
    name: 'Somebody small',
    how: 'Become parents',
    reward: 30,
    isReached: ({ family }) => Boolean(family?.child),
  },
  {
    id: 'wishes',
    group: 'Family',
    name: 'Good listeners',
    how: 'Guess ten wishes',
    reward: 40,
    isReached: ({ family }) => (family?.child?.granted ?? 0) >= 10,
  },
  {
    id: 'school',
    group: 'Family',
    name: 'The paper cone',
    how: 'See your child start school',
    reward: 25,
    isReached: ({ family }, _, now) =>
      Boolean(family?.child && ageOf(family.child.since, now) !== 'small'),
  },
  {
    id: 'teen',
    group: 'Family',
    name: 'Whatever',
    how: 'Live with a teenager',
    reward: 25,
    isReached: ({ family }, _, now) =>
      Boolean(family?.child && ageOf(family.child.since, now) === 'teen'),
  },
  {
    id: 'refused',
    group: 'Paperwork',
    name: 'Wrong blue',
    how: 'Have a form sent back',
    secret: true,
    reward: 5,
    isReached: (flat) =>
      papersOf(flat).some(
        ({ state, objected }) => state === 'refused' || objected,
      ),
  },
  {
    id: 'granted',
    group: 'Paperwork',
    name: 'Stamped',
    how: 'Get money from the state',
    reward: 15,
    isReached: (flat) =>
      papersOf(flat).some(({ state }) => state === 'granted'),
  },
  {
    id: 'forms',
    group: 'Paperwork',
    name: 'Fluent in German',
    how: 'Get every form approved',
    reward: 60,
    isReached: ({ benefits }) =>
      FORMS.every(({ id }) => benefits?.papers?.[id]?.state === 'granted'),
  },
]
export const findMilestone = (id: string) =>
  MILESTONES.find((milestone) => milestone.id === id)

/** What this flat has just reached for the first time. */
export const newlyReached = (
  flat: Flat,
  already: Readonly<Record<string, number>>,
  line: Line,
  now: number,
): Array<Milestone> =>
  MILESTONES.filter(
    ({ id, isReached }) =>
      !Object.hasOwn(already, id) && isReached(flat, line, now),
  )

/** Two lists of milestones as one. The first time counts. */
export const together = (
  one: Readonly<Record<string, number>> = {},
  two: Readonly<Record<string, number>> = {},
): Record<string, number> => {
  const all = { ...one }
  for (const [id, at] of Object.entries(two))
    all[id] = Math.min(at, all[id] ?? at)
  return all
}
