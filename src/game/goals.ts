import type { Arrival } from '../../convex/lib/arrivals'
import type { PetPlace } from '../../convex/lib/pet'
import { FOODS, TOYS } from '../../convex/lib/catalog.ts'
import { PET_FOOD } from '../../convex/lib/kitchen.ts'
import type { WishKind } from '../../convex/lib/favourite'

/**
 * What the game is about: every evening ends on the sofa, where the pet picks a
 * lap. This file is the way there, one step at a time. To lead people somewhere
 * else, change the steps here and nothing else.
 */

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
  /** Food and toys in the flat, by id. */
  has: (itemId: string) => boolean
  /** An empty box, for the pet to sit in. */
  hasBox: boolean
  wallet: number
  /** What it asks for right now. */
  wish: WishKind | null
  /** It has had its wishes, and waits for both of you on the sofa. */
  ready: boolean
  /** You are too full to eat. */
  full: boolean
  onSofa: boolean
  partnerOnSofa: boolean
  /** What the last evening brought, while nobody has tried it. */
  fresh: Pick<Arrival, 'name' | 'says' | 'onMap'> | null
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
  const { petName, partner, petAt } = facts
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
  if (facts.ready) {
    if (!facts.onSofa)
      return {
        label: 'Sit down on the sofa',
        why: `Both of you. ${petName} is about to pick a lap.`,
      }
    return facts.partnerOnSofa
      ? { label: 'Sit still', why: `${petName} is thinking about it.` }
      : {
          label: `Wait for ${partner.name}`,
          why: `${petName} wants to see both of you on the sofa.`,
        }
  }
  if (petAt?.at === 'lap')
    return petAt.userId === facts.me
      ? {
          label: `${petName} is on your lap`,
          why: 'Do not move. Do not even breathe loudly.',
        }
      : {
          label: `${petName} is on the lap of ${partner.name}`,
          why: 'Give it a reason to come to you.',
        }
  if (facts.wish === 'food') return feed(facts)
  if (facts.wish === 'play') return play(facts)
  if (facts.wish === 'stroke')
    return {
      label: `Stroke ${petName}`,
      why: 'It has a favourite spot. And one it hates.',
    }
  if (facts.fresh)
    return {
      label: `New: ${facts.fresh.name}`,
      why: facts.fresh.says,
      ...(facts.fresh.onMap && { opens: 'map' as const }),
    }
  if (!facts.full)
    return {
      label: 'Cook something for two',
      why: 'The stove knows what goes together. Eat at the table.',
    }
  return {
    label: `Keep an eye on ${petName}`,
    why: 'It wants something new any moment. Be the first to see it.',
  }
}

/**
 * Where a hungry pet's food is: in a parcel by the door, or put away in the
 * kitchen. Null if there is none that it would eat.
 */
export function whereFood({
  learned,
  parcels,
  away,
}: {
  learned: Facts['learned']
  /** What waits by the door, by id. */
  parcels: ReadonlyArray<string>
  /** What was put away in the kitchen, and how much of it. */
  away: Readonly<Record<string, number>>
}): 'door' | (typeof PET_FOOD)[string] | null {
  const eats = (itemId: string) =>
    FOODS.some(({ id }) => id === itemId) &&
    // What it has refused before does not help a hungry pet.
    !learned.some((one) => one.itemId === itemId && one.verdict === 'no')
  if (parcels.some(eats)) return 'door'
  const kept = Object.keys(away).find((id) => away[id] > 0 && eats(id))
  return kept === undefined ? null : PET_FOOD[kept]
}

/** Something it has never had, until you know what it loves. */
function feed({ petName, learned, has, wallet }: Facts): Goal {
  // It can love a toy as well, and that says nothing about food.
  const loves = learned
    .filter(
      ({ itemId, verdict }) =>
        verdict === 'loves' && FOODS.some(({ id }) => id === itemId),
    )
    .map(({ itemId }) => itemId)
  const known = loves.length > 0
  const label = known
    ? `Serve ${petName} what it loves`
    : `Find the food ${petName} loves`
  // The best first. Once you know them all, anything will do.
  const wanted = FOODS.filter(({ id }) =>
    known ? loves.includes(id) : !learned.some(({ itemId }) => itemId === id),
  )
  const choice = wanted.length > 0 ? wanted : FOODS
  const ready = choice.find(({ id }) => has(id))
  if (ready)
    return {
      label,
      why: known
        ? `${ready.name} is at home. Be the one who serves it.`
        : `${ready.name} is at home. Serve it and see.`,
    }
  const [next] = choice
  if (next.price > wallet)
    return {
      label: 'Earn some money',
      why: known
        ? `${next.name} costs €${next.price}.`
        : `${next.name} costs €${next.price}. It could be the one.`,
      opens: 'map',
    }
  return {
    label,
    why: known
      ? `Buy ${next.name.toLowerCase()} before somebody else does.`
      : `One of them lasts twice as long. Try ${next.name.toLowerCase()}.`,
    opens: 'shop',
  }
}

/** A toy that does not cost a week's wages, or the box it came in. */
function play({ petName, has, hasBox, wallet }: Facts): Goal {
  const label = `Play with ${petName}`
  if (TOYS.some(({ id }) => has(id)))
    return { label, why: 'There is a toy at home. Unbox it on the rug.' }
  if (hasBox)
    return { label, why: 'There is an empty box at home. Put it on the floor.' }
  const toy = TOYS[0]
  return toy.price <= wallet
    ? {
        label,
        why: 'It wants a toy, or just the box it comes in.',
        opens: 'shop',
      }
    : {
        label: 'Earn some money',
        why: `${petName} wants to play, and a toy costs €${toy.price}.`,
        opens: 'map',
      }
}
