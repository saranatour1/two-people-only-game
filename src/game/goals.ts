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

type Held = 'food' | 'toy' | 'thread' | 'other'

export type Facts = {
  petName: string
  partner: { id: string; name: string } | null
  me: string
  petAt: PetPlace | null
  isInBath: boolean
  isCross: boolean
  isPetFull: boolean
  learned: ReadonlyArray<{ itemId: string; verdict: string }>
  holds: Held | null
  partnerHolds: Held | null
  where: (itemId: string) => FoodPlace | null
  coming: ReadonlyArray<string>
  atPost: ReadonlyArray<string>
  hasBox: boolean
  hasFreeBox: boolean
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
  whyOnTouch?: string
  opens?: 'map' | 'shop' | 'invite'
  at?: string
  hasNoFood?: true
}

export const prizeOf = (petName: string) =>
  `Get ${petName} to pick your lap tonight`

const NEEDS_FREE_HANDS = /^(parcel-|kitchen-|toy$|boxes$|trash$|stroke$)/

export function nextGoal(facts: Facts): Goal {
  const goal = petAway(facts) ?? goalWithPet(facts)
  return facts.holds === 'other' && NEEDS_FREE_HANDS.test(goal.at ?? '')
    ? { ...goal, why: 'Your hands are full. Use or put down what you hold.' }
    : goal
}

function petAway(facts: Facts): Goal | null {
  const { petName, petAt, partner } = facts
  const about = 'pet'
  if (petAt?.at === 'out' && petAt.userId === facts.me)
    return {
      label: `Bring ${petName} home`,
      about,
      why: 'Walk back to your front door when you are done.',
    }
  if (petAt?.at === 'lost')
    return { label: `${petName} is gone`, about, opens: 'map' }
  if (petAt?.at === 'grandma')
    return {
      label: `Fetch ${petName}`,
      about,
      why: 'Grandma has it, on your landing.',
    }
  const isOut = petAt?.at === 'out'
  if (!isOut && !facts.isInBath) return null
  if (facts.wish === 'food' && facts.holds !== 'food') return feed(facts)
  return isOut
    ? {
        label: `Wait for ${petName}`,
        about,
        why: `${partner?.name ?? 'Someone'} is out with it.`,
      }
    : {
        label: `Wait for ${petName}`,
        about,
        why: 'It is having a bath.',
      }
}

function goalWithPet(facts: Facts): Goal {
  const { petName, partner, petAt } = facts
  if (facts.holds === 'thread')
    return {
      label: `Play with ${petName}`,
      about: 'play',
      why: 'Walk around, and it chases the thread.',
    }
  if (facts.holds === 'food' && facts.isPetFull)
    return {
      label: 'Put the food back',
      about: 'food',
      why: `${petName} is full. Save it for later.`,
    }
  if (facts.holds === 'food' || facts.holds === 'toy')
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
      (facts.partnerHolds === 'toy' || facts.partnerHolds === 'thread'))
  if (isOnIt) return stroke(facts, `${partner.name} is bringing what it wants.`)
  if (facts.wish === 'food') return feed(facts)
  if (facts.wish === 'play') return play(facts)
  if (facts.wish === 'stroke')
    return {
      ...stroke(facts, 'Press H to call it, then find the spot it likes best.'),
      whyOnTouch:
        'Call it with the paw behind the arrow, then find the spot it likes best.',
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

const stroke = ({ petName, isCross }: Facts, why: string): Goal =>
  isCross
    ? {
        label: `Leave ${petName} alone for a moment`,
        about: 'pet',
        why: 'It has had enough of hands for now.',
      }
    : { label: `Stroke ${petName}`, about: 'pet', why, at: 'stroke' }

function feed(facts: Facts): Goal {
  const { learned, noWork } = facts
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
  const known = FOODS.filter(
    ({ id }) =>
      !learned.some(({ itemId, verdict }) => itemId === id && verdict === 'no'),
  )
  const goal = foodFrom(choice, facts) ?? foodFrom(known, facts)
  if (goal) return goal
  const why = `${choice[0].name} costs €${choice[0].price}.`
  return noWork
    ? { ...stroke(facts, `${why} ${noWork}.`), hasNoFood: true }
    : {
        label: 'Earn some money',
        about: 'money',
        why,
        opens: 'map',
        hasNoFood: true,
      }
}

function foodFrom(
  choice: typeof FOODS,
  { petName, where, coming, atPost, wallet }: Facts,
): Goal | null {
  const about = 'food'
  const wish = `${petName} wants to eat.`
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
  const next = choice.find(({ price }) => price <= wallet)
  if (!next) return null
  return {
    label: `Buy ${named(next)}`,
    about,
    why: `${wish} Use the computer, or click here.`,
    whyOnTouch: `${wish} Use the computer, or tap here.`,
    opens: 'shop',
    at: 'computer',
  }
}

const hasEaten = ({ learned }: Facts) =>
  learned.some(({ itemId }) => FOODS.some(({ id }) => id === itemId))

const named = ({ name }: { name: string }) =>
  name.startsWith('Dr.') ? name : name[0].toLowerCase() + name.slice(1)

function play(facts: Facts): Goal {
  const { petName, learned, where, coming, atPost, wallet, noWork } = facts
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
  if (facts.hasBox)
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
  const isComing = TOYS.some(({ id }) => coming.includes(id))
  if (TOYS[0].price <= wallet && !isComing)
    return {
      label: 'Buy a toy',
      about,
      why: `${wish} Use the computer, or click here.`,
      whyOnTouch: `${wish} Use the computer, or tap here.`,
      opens: 'shop',
      at: 'computer',
    }
  if (facts.hasFreeBox)
    return {
      label: 'Take a box out of the trash',
      about,
      why: wish,
      at: 'trash',
    }
  if (isComing)
    return {
      label: 'Wait for the toy',
      about,
      why: `It comes to your front door. Stroke ${petName} until then.`,
    }
  const why = `${TOYS[0].name} costs €${TOYS[0].price}.`
  return noWork
    ? stroke(facts, `${why} ${noWork}.`)
    : { label: 'Earn some money', about: 'money', why, opens: 'map' }
}
