import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import type { ArrivalId } from './arrivals.ts'
import type { Collection } from './obsessions.ts'
import type { Family } from './family.ts'
import type { Paper } from './benefits.ts'
import { isComplete, obsessionWith } from './obsessions.ts'
import { EGGS } from './eggs.ts'
import { FRIEND_FROM, MOST } from './friendship.ts'

export const home = v.object({
  reached: v.optional(v.record(v.string(), v.number())),
  stuck: v.optional(v.array(v.string())),
})

export const keeps = home

export type Flat = {
  residents?: ReadonlyArray<string>
  wallet: number
  wasted: number
  learned?: ReadonlyArray<string>
  tastes?: { lovedFood: string }
  lastReaction?: { kind: string }
  players?: Record<string, { jailUntil?: number }>
  anger?: { scene?: { kind: string } }
  people?: {
    known?: Record<string, Record<string, { likes: number }>>
    eggs?: ReadonlyArray<string>
    empties?: Record<string, number>
  }
  care?: { chasedAt?: number }
  favourite?: { wins?: Record<string, number>; streak?: number }
  fishing?: { tasks?: ReadonlyArray<string> }
  visits?: { guests?: ReadonlyArray<object> }
  obsessions?: { players?: Record<string, { pieces: Collection }> }
  family?: Family
  benefits?: { papers?: Record<string, Paper> }
}
export type Line = { kind: string; money?: number }

const NOTHING_SAID: Line = { kind: '' }

type Group = 'Home' | 'Pet' | 'Town' | 'Trouble' | 'Family' | 'Paperwork'
export type Milestone = {
  id: string
  group: Group
  name: string
  how: string
  secret?: true
  needs?: ArrivalId
  reward: number
  on?: string
  reads?: ReadonlyArray<keyof Flat>
  isReached?: (flat: Flat, line: Line, now: number) => boolean
}

const papersOf = ({ benefits }: Flat) => Object.values(benefits?.papers ?? {})

const isLikedInTown = ({ people }: Flat, least: number) =>
  Object.values(people?.known ?? {}).some((known) =>
    Object.values(known).some(({ likes }) => likes >= least),
  )

export const MILESTONES: ReadonlyArray<Milestone> = [
  {
    id: 'two',
    group: 'Home',
    name: 'Two toothbrushes',
    how: 'Move in together',
    reward: 10,
    reads: ['residents'],
    isReached: ({ residents }) => (residents?.length ?? 0) > 1,
  },
  {
    id: 'wages',
    group: 'Home',
    name: 'Honest work',
    how: 'Bring home the first wages',
    reward: 10,
    on: 'shift',
    isReached: (_, { money }) => (money ?? 0) > 0,
  },
  {
    id: 'dinner',
    group: 'Home',
    name: 'Table for two',
    how: 'Eat together at home',
    reward: 10,
    on: 'dinner',
  },
  {
    id: 'guests',
    group: 'Home',
    name: 'Shoes off, please',
    how: 'Let the neighbours in',
    reward: 10,
    reads: ['visits'],
    isReached: ({ visits }) => (visits?.guests?.length ?? 0) > 0,
  },
  {
    id: 'thousand',
    group: 'Home',
    name: 'Four digits',
    how: 'Have €1,000 at once',
    reward: 50,
    reads: ['wallet'],
    isReached: ({ wallet }) => wallet >= 1_000,
  },
  {
    id: 'loved',
    group: 'Pet',
    name: 'This is the one',
    how: 'Find the food your pet loves',
    reward: 20,
    reads: ['learned', 'tastes'],
    isReached: ({ learned = [], tastes }) =>
      tastes !== undefined && learned.includes(tastes.lovedFood),
  },
  {
    id: 'picked',
    group: 'Pet',
    name: 'The chosen one',
    how: 'Sit on the sofa until your pet picks a lap',
    reward: 10,
    reads: ['favourite'],
    isReached: ({ favourite }) => Object.keys(favourite?.wins ?? {}).length > 0,
  },
  {
    id: 'fair',
    group: 'Pet',
    name: 'Fair is fair',
    how: 'Each be picked at least once',
    reward: 15,
    reads: ['favourite'],
    isReached: ({ favourite }) => Object.keys(favourite?.wins ?? {}).length > 1,
  },
  {
    id: 'streak',
    group: 'Pet',
    name: 'Not even close',
    how: 'Be picked three evenings in a row',
    reward: 25,
    reads: ['favourite'],
    isReached: ({ favourite }) => (favourite?.streak ?? 0) >= 3,
  },
  {
    id: 'thread',
    group: 'Pet',
    name: 'It cost nothing',
    how: 'Let your pet hunt a ball of thread',
    reward: 5,
    reads: ['care'],
    isReached: ({ care }) => care?.chasedAt !== undefined,
  },
  {
    id: 'found',
    group: 'Pet',
    name: 'Not impressed',
    how: 'Find your pet after it ran off',
    reward: 15,
    on: 'found',
  },
  {
    id: 'box',
    group: 'Pet',
    name: 'The box wins',
    how: 'Lose to cardboard',
    reward: 5,
    reads: ['lastReaction'],
    isReached: ({ lastReaction }) => lastReaction?.kind === 'box',
  },
  {
    id: 'wasted',
    group: 'Pet',
    name: 'It was on offer',
    how: 'Waste €100 on your pet',
    reward: 10,
    reads: ['wasted'],
    isReached: ({ wasted }) => wasted >= 100,
  },
  {
    id: 'ruined',
    group: 'Pet',
    name: 'Patron of the arts',
    how: 'Waste €500 on your pet',
    reward: 40,
    reads: ['wasted'],
    isReached: ({ wasted }) => wasted >= 500,
  },
  {
    id: 'friend',
    group: 'Town',
    name: 'Somebody waved back',
    how: 'Make a friend in town',
    needs: 'favours',
    reward: 15,
    reads: ['people'],
    isReached: (flat) => isLikedInTown(flat, FRIEND_FROM),
  },
  {
    id: 'best',
    group: 'Town',
    name: 'On first-name terms',
    how: 'Become the best friend of somebody in town',
    needs: 'favours',
    reward: 40,
    reads: ['people'],
    isReached: (flat) => isLikedInTown(flat, MOST),
  },
  {
    id: 'eggs',
    group: 'Town',
    name: 'Nothing gets past you',
    how: `Find all ${EGGS.length} odd little things`,
    reward: 40,
    reads: ['people'],
    isReached: ({ people }) =>
      EGGS.every(({ id }) => people?.eggs?.includes(id)),
  },
  {
    id: 'pfand',
    group: 'Town',
    name: 'Eight cents each',
    how: 'Return your empty bottles',
    reward: 5,
    on: 'pfand',
  },
  {
    id: 'empties',
    group: 'Town',
    name: 'Are you done with that?',
    how: 'Return a bottle that somebody in town gave you',
    reward: 5,
    on: 'pfand',
    reads: ['people'],
    isReached: ({ people }) => Object.keys(people?.empties ?? {}).length > 0,
  },
  {
    id: 'fish',
    group: 'Town',
    name: 'Petri Heil',
    how: 'Catch your first fish',
    reward: 10,
    reads: ['fishing'],
    isReached: ({ fishing }) => fishing?.tasks?.includes('first') ?? false,
  },
  {
    id: 'heinz',
    group: 'Town',
    name: 'The one that did not get away',
    how: 'Catch Old Heinz',
    secret: true,
    reward: 50,
    reads: ['fishing'],
    isReached: ({ fishing }) => fishing?.tasks?.includes('heinz') ?? false,
  },
  {
    id: 'coaster',
    group: 'Town',
    name: 'The other one screamed',
    how: 'Ride the roller coaster together',
    needs: 'heidepark',
    reward: 15,
    on: 'heidepark',
  },
  {
    id: 'set',
    group: 'Town',
    name: 'And now?',
    how: 'Complete a collection',
    reward: 40,
    reads: ['obsessions'],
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
    on: 'sick',
    isReached: (_, { money }) => (money ?? 0) > 0,
  },
  {
    id: 'hug',
    group: 'Trouble',
    name: 'Fine. Come here.',
    how: 'Make up after a fight',
    reward: 10,
    on: 'anger',
    reads: ['anger'],
    isReached: ({ anger }) =>
      ['hug', 'forgiven'].includes(anger?.scene?.kind ?? ''),
  },
  {
    id: 'jail',
    group: 'Trouble',
    name: 'Room without a view',
    how: 'Go to jail',
    needs: 'police',
    secret: true,
    reward: 5,
    reads: ['players'],
    isReached: ({ players }, _, now) =>
      Object.values(players ?? {}).some(({ jailUntil = 0 }) => jailUntil > now),
  },
  {
    id: 'dead',
    group: 'Trouble',
    name: 'Till death',
    how: 'Die together',
    needs: 'death',
    secret: true,
    reward: 5,
    on: 'death',
  },
  {
    id: 'engaged',
    group: 'Family',
    name: 'They said yes',
    how: 'Get engaged',
    needs: 'family',
    reward: 10,
    reads: ['family'],
    isReached: ({ family }) => Boolean(family?.engaged || family?.married),
  },
  {
    id: 'married',
    group: 'Family',
    name: 'Now it is official',
    how: 'Marry at the registry office',
    needs: 'family',
    reward: 50,
    reads: ['family'],
    isReached: ({ family }) => Boolean(family?.married),
  },
  {
    id: 'three',
    group: 'Family',
    name: 'Three and five',
    how: 'Change your tax classes',
    needs: 'family',
    reward: 15,
    reads: ['family'],
    isReached: ({ family }) => Boolean(family?.married?.top),
  },
  {
    id: 'refused',
    group: 'Paperwork',
    name: 'Wrong blue',
    how: 'Have a form sent back',
    needs: 'offices',
    secret: true,
    reward: 5,
    reads: ['benefits'],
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
    needs: 'offices',
    reward: 15,
    reads: ['benefits'],
    isReached: (flat) =>
      papersOf(flat).some(({ state }) => state === 'granted'),
  },
  {
    id: 'filed',
    group: 'Paperwork',
    name: 'Yours sincerely',
    how: 'File a tax return',
    needs: 'offices',
    reward: 20,
    on: 'tax',
  },
]
export const findMilestone = (id: string) =>
  MILESTONES.find((milestone) => milestone.id === id)

export const milestonesOn = ({ kind }: Line): Array<Milestone> =>
  MILESTONES.filter(({ on }) => on === kind)

const STATES = MILESTONES.filter(({ on }) => on === undefined)
export const WATCHED = new Set(STATES.flatMap(({ reads = [] }) => reads))

export const isWatched = (name: string): name is keyof Flat =>
  WATCHED.has(name as keyof Flat)

export const alsoReadFor = (
  changed: ReadonlyArray<string>,
): Array<keyof Flat> => [
  ...new Set(
    STATES.flatMap(({ reads = [] }) =>
      reads.some((name) => changed.includes(name)) ? reads : [],
    ),
  ),
]

export const reachedSoFar = (flat: Flat, now: number): Array<Milestone> =>
  STATES.filter(({ isReached }) => isReached?.(flat, NOTHING_SAID, now))

export const reachedBy = (
  before: Flat,
  after: Flat,
  changed: ReadonlyArray<string>,
  now: number,
): Array<Milestone> =>
  STATES.filter(
    ({ reads = [], isReached }) =>
      reads.some((name) => changed.includes(name)) &&
      isReached?.(after, NOTHING_SAID, now) &&
      !isReached(before, NOTHING_SAID, now),
  )

export const withSticker = (
  { reached = {}, stuck = [] }: Infer<typeof home>,
  id: string,
): Array<string> | null =>
  Object.hasOwn(reached, id) && !stuck.includes(id) ? [...stuck, id] : null

export const mergeStuck = (
  one: ReadonlyArray<string> = [],
  two: ReadonlyArray<string> = [],
): Array<string> => [...new Set([...one, ...two])]

export const mergeMilestones = (
  one: Readonly<Record<string, number>> = {},
  two: Readonly<Record<string, number>> = {},
): Record<string, number> => {
  const all = { ...one }
  for (const [id, at] of Object.entries(two))
    all[id] = Math.min(at, all[id] ?? at)
  return all
}
