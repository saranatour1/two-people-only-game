import type { Arrival } from '../../convex/lib/arrivals'
import type { PetPlace } from '../../convex/lib/pet'
import { FOODS, TOYS } from '../../convex/lib/catalog.ts'
import { PET_FOOD } from '../../convex/lib/kitchen.ts'
import type { WishKind } from '../../convex/lib/favourite'

export type Facts = {
  petName: string
  partner: { id: string; name: string } | null
  me: string
  petAt: PetPlace | null
  learned: ReadonlyArray<{ itemId: string; verdict: string }>
  holds: 'food' | 'toy' | null
  has: (itemId: string) => boolean
  atPost: ReadonlyArray<string>
  hasBox: boolean
  wallet: number
  noWork: string | null
  wish: WishKind | null
  ready: boolean
  full: boolean
  onSofa: boolean
  partnerOnSofa: boolean
  fresh: Pick<Arrival, 'name' | 'says' | 'onMap'> | null
}

export type Goal = {
  label: string
  about: 'food' | 'play' | 'pet' | 'sofa' | 'cook' | 'money' | 'invite' | 'new'
  why?: string
  opens?: 'map' | 'shop' | 'invite'
}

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

export function whereFood({
  learned,
  parcels,
  away,
}: {
  learned: Facts['learned']
  parcels: ReadonlyArray<string>
  away: Readonly<Record<string, number>>
}): 'door' | (typeof PET_FOOD)[string] | null {
  const eats = (itemId: string) =>
    FOODS.some(({ id }) => id === itemId) &&
    !learned.some((one) => one.itemId === itemId && one.verdict === 'no')
  if (parcels.some(eats)) return 'door'
  const kept = Object.keys(away).find((id) => away[id] > 0 && eats(id))
  return kept === undefined ? null : PET_FOOD[kept]
}

const earn = (why: string, noWork: string | null): Goal => ({
  label: 'Earn some money',
  about: 'money',
  why: noWork ? `${why} ${noWork}.` : why,
  ...(!noWork && { opens: 'map' }),
})

function feed(facts: Facts): Goal {
  const { petName, learned, has, atPost, wallet, noWork } = facts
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

const named = ({ name }: { name: string }) =>
  name.startsWith('Dr.') ? name : name[0].toLowerCase() + name.slice(1)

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
