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
  /** What waits for you at the post office. */
  atPost: ReadonlyArray<string>
  /** An empty box, for the pet to sit in. */
  hasBox: boolean
  wallet: number
  /** Why nobody can earn any, at night and on Sundays. */
  noWork: string | null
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
  /** What it is about, for its picture. */
  about: 'food' | 'play' | 'pet' | 'sofa' | 'cook' | 'money' | 'invite' | 'new'
  /** How, in one short sentence. Left out when something else says it already. */
  why?: string
  /** What pressing it opens. */
  opens?: 'map' | 'shop' | 'invite'
}

/** What the two of you are playing for. */
export const prizeOf = (petName: string) =>
  `Get ${petName} to pick your lap tonight`

export function nextGoal(facts: Facts): Goal {
  const { petName, partner, petAt } = facts
  if (!partner)
    return {
      label: 'Invite your partner',
      about: 'invite',
      why: `${petName} picks between two laps.`,
      opens: 'invite',
    }
  // The bar about your hands says where it goes.
  if (facts.holds)
    return facts.holds === 'food'
      ? { label: `Feed ${petName}`, about: 'food' }
      : { label: `Play with ${petName}`, about: 'play' }
  if (facts.ready) {
    const why = `${petName} picks a lap once you both sit there.`
    if (!facts.onSofa)
      return { label: 'Sit down on the sofa', about: 'sofa', why }
    return facts.partnerOnSofa
      ? { label: 'Sit still', about: 'sofa', why: `${petName} is choosing.` }
      : { label: `Wait for ${partner.name}`, about: 'sofa', why }
  }
  if (petAt?.at === 'lap')
    return petAt.userId === facts.me
      ? {
          label: `${petName} is on your lap`,
          about: 'pet',
          why: 'It jumps off when you get up.',
        }
      : { label: `${petName} is on the lap of ${partner.name}`, about: 'pet' }
  if (facts.wish === 'food') return feed(facts)
  if (facts.wish === 'play') return play(facts)
  if (facts.wish === 'stroke')
    return {
      label: `Stroke ${petName}`,
      about: 'pet',
      why: 'Find the spot that it likes best.',
    }
  if (facts.fresh)
    return {
      label: `New: ${facts.fresh.name}`,
      about: 'new',
      why: facts.fresh.says,
      ...(facts.fresh.onMap && { opens: 'map' as const }),
    }
  if (!facts.full)
    return {
      label: 'Cook something for two',
      about: 'cook',
      why: 'Use the stove, then eat at the table.',
    }
  return {
    label: `Keep an eye on ${petName}`,
    about: 'pet',
    why: 'It will want something soon.',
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

/** Too poor for something, which only work can change. */
const earn = (why: string, noWork: string | null): Goal => ({
  label: 'Earn some money',
  about: 'money',
  why: noWork ? `${why} ${noWork}.` : why,
  // At night there is nothing on the map that pays.
  ...(!noWork && { opens: 'map' }),
})

/** Something it has never had, until you know what it loves. */
function feed(facts: Facts): Goal {
  const { petName, learned, has, atPost, wallet, noWork } = facts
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
  if (ready) return { label, about: 'food', why: `Serve the ${named(ready)}.` }
  const parcel = choice.find(({ id }) => atPost.includes(id))
  if (parcel)
    return {
      label,
      about: 'food',
      why: `Fetch the ${named(parcel)} from the post office.`,
      opens: 'map',
    }
  const [next] = choice
  if (next.price > wallet)
    return earn(`${next.name} costs €${next.price}.`, noWork)
  return { label, about: 'food', why: `Buy ${named(next)}.`, opens: 'shop' }
}

/** In the middle of a sentence. Only a doctor keeps the capital. */
const named = ({ name }: { name: string }) =>
  name.startsWith('Dr.') ? name : name[0].toLowerCase() + name.slice(1)

/** A toy that does not cost a week's wages, or the box it came in. */
function play({ petName, has, hasBox, atPost, wallet, noWork }: Facts): Goal {
  const label = `Play with ${petName}`
  const about = 'play'
  if (TOYS.some(({ id }) => has(id)))
    return { label, about, why: 'Unbox the toy on the rug.' }
  if (hasBox) return { label, about, why: 'Put the empty box on the floor.' }
  if (TOYS.some(({ id }) => atPost.includes(id)))
    return {
      label,
      about,
      why: 'Fetch the toy from the post office.',
      opens: 'map',
    }
  const toy = TOYS[0]
  return toy.price <= wallet
    ? { label, about, why: 'Buy a toy.', opens: 'shop' }
    : earn(`A toy costs €${toy.price}.`, noWork)
}
