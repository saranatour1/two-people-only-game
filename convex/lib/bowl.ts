import type { Doc } from '../_generated/dataModel'
import { arrivedIn, isHere } from './arrivals.ts'
import { saladStage } from './death.ts'
import type { SaladStage } from './death.ts'
import type { Kitchen } from './kitchen.ts'

/** Grandma's bowl: she fills it, you empty it, and then she wants it back. */

/** What is in it, or else where it is and how it looks. */
export type Bowl = Exclude<SaladStage, 'none'> | 'dirty' | 'clean' | 'away'

/** She is quicker when nobody makes her come and get it. */
export const REFILL_MS = 5 * 60_000

export function bowlOf(
  {
    bowl,
    saladAt,
    tempts,
  }: {
    bowl: Kitchen['bowl']
    /** When she last filled it herself, or will. */
    saladAt: number
    /** Whether salad already stays out until it can kill somebody. */
    tempts: boolean
  },
  now: number,
): Bowl {
  if (bowl?.clean) return 'clean'
  if (bowl?.fullAt === undefined) {
    const stage = tempts ? saladStage(saladAt, now) : 'none'
    return stage === 'none' ? 'dirty' : stage
  }
  const stage = saladStage(bowl.fullAt, now)
  if (stage === 'none') return 'away'
  return tempts || stage === 'fresh' ? stage : 'dirty'
}

export const isFull = (bowl: Bowl): bowl is Exclude<SaladStage, 'none'> =>
  bowl === 'fresh' || bowl === 'smelly' || bowl === 'alive'

type Home = Pick<
  Doc<'households'>,
  '_id' | '_creationTime' | 'kitchen' | 'death'
>
/** When what is in it was made. There has been a bowl since you moved in. */
export const filledAt = ({ kitchen, death, _creationTime }: Home) =>
  kitchen?.bowl?.fullAt ?? death?.saladAt ?? _creationTime

/** Whether dying has arrived in this flat, and salad may go off. */
export const canSaladGoOff = (home: Doc<'households'>) =>
  isHere(arrivedIn(home), 'death')

export const bowlIn = (home: Doc<'households'>, now: number) =>
  bowlOf(
    {
      bowl: home.kitchen?.bowl,
      saladAt: filledAt(home),
      tempts: canSaladGoOff(home),
    },
    now,
  )
