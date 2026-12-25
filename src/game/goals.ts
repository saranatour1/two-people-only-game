import type { Arrival } from '../../convex/lib/arrivals'
import type { PetPlace } from '../../convex/lib/pet'
import { FOODS, TOYS } from '../../convex/lib/catalog.ts'
import { PET_FOOD } from '../../convex/lib/kitchen.ts'
import type { WishKind } from '../../convex/lib/favourite'

export type FoodPlace = 'door' | (typeof PET_FOOD)[string]

export const FOOD_IS: Record<FoodPlace, string> = {
  door: 'The food is by the front door.',
  fridge: 'There is food in the fridge.',
  cupboard: 'There is food in the kitchen cupboard.',
  pantry: 'There is food in the pantry.',
}

const IT_IS: Record<FoodPlace, string> = {
  door: 'It is by the front door.',
  fridge: 'It is in the fridge.',
  cupboard: 'It is in the kitchen cupboard.',
  pantry: 'It is in the pantry.',
}

type Held = 'food' | 'toy' | 'thread'

export type Facts = {
  petName: string
  partner: { id: string; name: string } | null
  me: string
  petAt: PetPlace | null
  learned: ReadonlyArray<{ itemId: string; verdict: string }>
  holds: Held | null
  partnerHolds: Held | null
  where: (itemId: string) => FoodPlace | null
  coming: ReadonlyArray<string>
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
  isFirstEvening: boolean
  hasNewNeighbours: boolean
}

export type Goal = {
  label: string
  about: 'food' | 'play' | 'pet' | 'sofa' | 'cook' | 'money' | 'invite' | 'new'
  why?: string
  opens?: 'map' | 'shop' | 'invite'
  at?: string
}

export const prizeOf = (petName: string) =>
  `Get ${petName} to pick your lap tonight`

export function nextGoal(facts: Facts): Goal {
  const { petName, partner, petAt } = facts
  if (facts.holds === 'thread')
    return {
      label: `Play with ${petName}`,
      about: 'play',
      why: 'Walk around, and it chases the thread.',
    }
  if (facts.holds)
    return facts.holds === 'food'
      ? {
          label: `Feed ${petName}`,
          about: 'food',
          why: 'Put it in the bowl in the kitchen.',
          at: 'bowl',
        }
      : {
          label: `Play with ${petName}`,
          about: 'play',
          why: 'Put it on the living room rug.',
          at: 'rug',
        }
  if (!partner && facts.wish === 'food' && !hasEaten(facts)) return feed(facts)
  if (!partner)
    return {
      label: 'Invite your partner',
      about: 'invite',
      why: `${petName} picks between two laps.`,
      opens: 'invite',
    }
  if (facts.ready) {
    const why = `${petName} picks a lap once you both sit there.`
    if (!facts.onSofa)
      return {
        label: 'Sit down on the sofa',
        about: 'sofa',
        why,
        at: 'rest-sofa',
      }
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
  const isOnIt =
    (facts.wish === 'food' && facts.partnerHolds === 'food') ||
    (facts.wish === 'play' &&
      facts.partnerHolds !== null &&
      facts.partnerHolds !== 'food')
  if (isOnIt)
    return {
      label: `Stroke ${petName}`,
      about: 'pet',
      why: `${partner.name} is bringing what it wants.`,
      at: 'stroke',
    }
  if (facts.wish === 'food') return feed(facts)
  if (facts.wish === 'play') return play(facts)
  if (facts.wish === 'stroke')
    return {
      label: `Stroke ${petName}`,
      about: 'pet',
      why: 'Press H to call it, then find the spot it likes best.',
      at: 'stroke',
    }
  if (facts.isFirstEvening)
    return {
      label: 'Wait for the next wish',
      about: 'pet',
      why: `It shows over the head of ${petName}.`,
    }
  if (facts.hasNewNeighbours)
    return {
      label: 'Ring at your neighbours’ door',
      about: 'new',
      why: 'They live on your landing. You can meet their pet.',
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
      why: 'The cookbook is at the stove.',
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
}): FoodPlace | null {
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
  const { petName, learned, where, coming, atPost, wallet, noWork } = facts
  const about = 'food'
  const wish = `${petName} wants to eat.`
  const loves = learned
    .filter(
      ({ itemId, verdict }) =>
        verdict === 'loves' && FOODS.some(({ id }) => id === itemId),
    )
    .map(({ itemId }) => itemId)
  const wanted = FOODS.filter(({ id }) =>
    loves.length > 0
      ? loves.includes(id)
      : !learned.some(({ itemId }) => itemId === id),
  )
  const choice = wanted.length > 0 ? wanted : FOODS
  const ready = choice.find(({ id }) => where(id))
  const place = ready && where(ready.id)
  if (place)
    return {
      label: `Get the ${named(ready)}`,
      about,
      why: `${wish} ${IT_IS[place]}`,
      at: place === 'door' ? `parcel-${ready.id}` : `kitchen-${place}`,
    }
  if (choice.some(({ id }) => coming.includes(id)))
    return {
      label: 'Wait for the food',
      about,
      why: `It comes to your front door. Stroke ${petName} until then.`,
    }
  const parcel = choice.find(({ id }) => atPost.includes(id))
  if (parcel)
    return {
      label: `Fetch the ${named(parcel)}`,
      about,
      why: `${wish} It is at the post office.`,
      opens: 'map',
    }
  const [next] = choice
  if (next.price > wallet)
    return earn(`${next.name} costs €${next.price}.`, noWork)
  return {
    label: `Buy ${named(next)}`,
    about,
    why: `${wish} Use the computer, or click here.`,
    opens: 'shop',
    at: 'computer',
  }
}

const hasEaten = ({ learned }: Facts) =>
  learned.some(({ itemId }) => FOODS.some(({ id }) => id === itemId))

const named = ({ name }: { name: string }) =>
  name.startsWith('Dr.') ? name : name[0].toLowerCase() + name.slice(1)

function play({
  petName,
  learned,
  where,
  coming,
  hasBox,
  atPost,
  wallet,
}: Facts): Goal {
  const about = 'play'
  const wish = `${petName} wants to play.`
  const mine = TOYS.filter(({ id }) => where(id))
  const isLoved = (toy: string) =>
    learned.some(({ itemId, verdict }) => itemId === toy && verdict === 'loves')
  if (mine.some(({ id }) => isLoved(id)))
    return {
      label: `Play with ${petName}`,
      about,
      why: 'Its favourite toy is behind the sofa.',
      at: 'toy',
    }
  if (mine.length > 0)
    return {
      label: 'Get the toy',
      about,
      why: `${wish} ${IT_IS.door}`,
      at: `parcel-${mine[0].id}`,
    }
  if (hasBox)
    return {
      label: 'Get the empty box',
      about,
      why: `${wish} It is beside the trash.`,
      at: 'boxes',
    }
  if (TOYS.some(({ id }) => atPost.includes(id)))
    return {
      label: 'Fetch the toy',
      about,
      why: `${wish} It is at the post office.`,
      opens: 'map',
    }
  return TOYS[0].price <= wallet && !TOYS.some(({ id }) => coming.includes(id))
    ? {
        label: 'Buy a toy',
        about,
        why: `${wish} Use the computer, or click here.`,
        opens: 'shop',
        at: 'computer',
      }
    : { label: 'Take a box out of the trash', about, why: wish, at: 'trash' }
}
