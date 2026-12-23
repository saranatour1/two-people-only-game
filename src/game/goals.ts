import type { PetPlace } from '../../convex/lib/pet'
import { FOODS } from '../../convex/lib/catalog.ts'

/**
 * What the game is about: every evening ends on the sofa, where the pet picks a
 * lap. This file is the way there, one step at a time. To lead people somewhere
 * else, change the steps here and nothing else.
 */

/** From this hour on it is evening, until late at night. */
const EVENING = { from: 19, to: 2 } as const
export const isEvening = (hour: number) =>
  hour >= EVENING.from || hour < EVENING.to

/** Everything the next step depends on. */
export type Facts = {
  petName: string
  /** Null while you live alone. */
  partner: { id: string; name: string } | null
  me: string
  petAt: PetPlace | null
  /** Foods it has been served, and what it thinks of them. */
  learned: ReadonlyArray<{ itemId: string; verdict: string }>
  /** Pet food or a toy that you hold right now. */
  holds: 'food' | 'toy' | null
  /** Food in the flat, by id. */
  hasFood: (itemId: string) => boolean
  wallet: number
  /** You stroked it since this morning. */
  stroked: boolean
  /** You are too full to eat. */
  full: boolean
  /** The hour of the day in the game. */
  hour: number
  onSofa: boolean
}

export type Goal = {
  label: string
  /** Why, or how. One short sentence, or two. */
  why: string
  /** What pressing it opens. */
  opens?: 'map' | 'shop'
}

/** What the two of you are playing for. */
export const prizeOf = (petName: string) =>
  `Tonight: be the one ${petName} picks`

export function nextGoal(facts: Facts): Goal {
  const { petName, partner, petAt, learned, wallet, hour } = facts
  if (!partner)
    return {
      label: 'Invite your partner',
      why: `${petName} needs two laps to choose from.`,
    }
  if (facts.holds)
    return facts.holds === 'food'
      ? {
          label: `Feed ${petName}`,
          why: 'Serve it at the bowl in the kitchen.',
        }
      : {
          label: `Play with ${petName}`,
          why: 'Put it down on the rug by the easy chair.',
        }
  if (petAt?.at === 'lap')
    return petAt.userId === facts.me
      ? {
          label: `${petName} has picked you`,
          why: 'Do not move. Do not even breathe loudly.',
        }
      : {
          label: `${petName} has picked ${partner.name}`,
          why: 'Sit down beside them. It gets bored of everybody.',
        }
  if (facts.onSofa)
    return { label: 'Sit still', why: `${petName} is thinking about it.` }
  if (isEvening(hour))
    return {
      label: 'Sit down on the sofa',
      why: `It is evening. ${petName} is looking for a lap.`,
    }

  if (!learned.some(({ verdict }) => verdict === 'loves')) {
    const untried = FOODS.filter(
      ({ id }) => !learned.some(({ itemId }) => itemId === id),
    )
    const label = `Find the food ${petName} loves`
    const ready = untried.find(({ id }) => facts.hasFood(id))
    if (ready)
      return { label, why: `${ready.name} is at home. Serve it and see.` }
    const next = untried.at(0)
    if (next)
      return next.price <= wallet
        ? {
            label,
            why: `One of them lasts twice as long. Try ${next.name.toLowerCase()}.`,
            opens: 'shop',
          }
        : {
            label: 'Earn some money',
            why: `${next.name} costs €${next.price}. It could be the one.`,
            opens: 'map',
          }
  }
  if (!facts.stroked)
    return {
      label: `Stroke ${petName}`,
      why: 'It has a favourite spot. And one it hates.',
    }
  if (!facts.full)
    return {
      label: 'Cook something for two',
      why: 'The stove knows what goes together. Eat at the table.',
    }
  return {
    label: `Spoil ${petName} until evening`,
    why: 'Then it goes to the sofa and picks a lap.',
  }
}
