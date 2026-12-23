import { v } from 'convex/values'
import type { Infer } from 'convex/values'

/**
 * Everyone a player can be, and what each of them wears. Clothes fit everyone
 * with the same `build`. Their models are listed in `src/game/world/bodies.ts`.
 */
export const PEOPLE = [
  { id: 'short', name: 'Short hair', outfit: 'Blue shirt', build: 'a' },
  { id: 'ponytail', name: 'Ponytail', outfit: 'Pink shirt', build: 'b' },
  { id: 'waves', name: 'Wavy hair', outfit: 'Henley', build: 'a' },
  { id: 'bob', name: 'Long bob', outfit: 'Strap top', build: 'b' },
  { id: 'afro', name: 'Afro and beard', outfit: 'Leather jacket', build: 'a' },
  { id: 'curls', name: 'Curls', outfit: 'Patterned blouse', build: 'b' },
  { id: 'buzz', name: 'Cropped curls', outfit: 'Denim jacket', build: 'a' },
  { id: 'headscarf', name: 'Headscarf', outfit: 'Long tunic', build: 'b' },
  { id: 'swept', name: 'Swept back', outfit: 'Track jacket', build: 'a' },
  { id: 'long', name: 'Long hair', outfit: 'Printed T-shirt', build: 'b' },
  { id: 'silver', name: 'Silver hair', outfit: 'Tweed jacket', build: 'a' },
  { id: 'pixie', name: 'Pixie cut', outfit: 'Waistcoat', build: 'b' },
  { id: 'beard', name: 'Gray beard', outfit: 'Fishing vest', build: 'a' },
  { id: 'updo', name: 'Pinned up', outfit: 'Knit dress', build: 'b' },
  {
    id: 'tousled',
    name: 'Tousled hair',
    outfit: 'Polo and shorts',
    build: 'a',
  },
  {
    id: 'auburn',
    name: 'Very long hair',
    outfit: 'Shirt and skirt',
    build: 'b',
  },
  {
    id: 'collarlength',
    name: 'Collar length',
    outfit: 'Knit sweater',
    build: 'a',
  },
  { id: 'sidebob', name: 'Short bob', outfit: 'Blazer', build: 'b' },
  { id: 'blond', name: 'Short curls', outfit: 'T-shirt', build: 'a' },
  { id: 'bun', name: 'Bun', outfit: 'Scoop neck T-shirt', build: 'b' },
  { id: 'quiff', name: 'Quiff', outfit: 'Hoodie', build: 'a' },
  { id: 'layers', name: 'Layers', outfit: 'Wrap cardigan', build: 'b' },
  { id: 'receding', name: 'Receding hair', outfit: 'Gray shirt', build: 'a' },
  {
    id: 'sleek',
    name: 'Low ponytail',
    outfit: 'Cardigan and skirt',
    build: 'b',
  },
] as const
type PersonId = (typeof PEOPLE)[number]['id']

export const SKIN_COLORS = [
  { id: 'porcelain', name: 'Porcelain', color: '#cd9f8a' },
  { id: 'fair', name: 'Fair', color: '#c08d71' },
  { id: 'peach', name: 'Peach', color: '#b27e5f' },
  { id: 'honey', name: 'Honey', color: '#a87549' },
  { id: 'olive', name: 'Olive', color: '#956a48' },
  { id: 'tan', name: 'Tan', color: '#80553a' },
  { id: 'brown', name: 'Brown', color: '#68442f' },
  { id: 'umber', name: 'Umber', color: '#4e3324' },
  { id: 'deep', name: 'Deep', color: '#3b261c' },
] as const

export const EYE_COLORS = [
  { id: 'dark', name: 'Dark brown', color: '#3a2417' },
  { id: 'brown', name: 'Brown', color: '#6d4424' },
  { id: 'amber', name: 'Amber', color: '#a3702c' },
  { id: 'hazel', name: 'Hazel', color: '#7d7340' },
  { id: 'green', name: 'Green', color: '#5d8455' },
  { id: 'blue', name: 'Blue', color: '#5686b5' },
  { id: 'gray', name: 'Gray', color: '#8b98a1' },
] as const

export const HAIR_COLORS = [
  { id: 'black', name: 'Black', color: '#1d1917' },
  { id: 'darkbrown', name: 'Dark brown', color: '#38261c' },
  { id: 'brown', name: 'Brown', color: '#573a28' },
  { id: 'chestnut', name: 'Chestnut', color: '#7a4a2c' },
  { id: 'copper', name: 'Copper', color: '#a9532a' },
  { id: 'blonde', name: 'Blonde', color: '#c9a36a' },
  { id: 'platinum', name: 'Platinum', color: '#ddd0b8' },
  { id: 'gray', name: 'Gray', color: '#94918d' },
  { id: 'wine', name: 'Wine red', color: '#6f2436' },
  { id: 'rose', name: 'Rose', color: '#c0708a' },
  { id: 'violet', name: 'Violet', color: '#6c5191' },
  { id: 'blue', name: 'Blue', color: '#41648f' },
  { id: 'green', name: 'Green', color: '#4d7a5f' },
] as const

export const CLOTHES_COLORS = [
  { id: 'black', name: 'Black', color: '#242426' },
  { id: 'gray', name: 'Gray', color: '#7d7f82' },
  { id: 'white', name: 'White', color: '#e6e3dc' },
  { id: 'sand', name: 'Sand', color: '#bfa57f' },
  { id: 'brown', name: 'Brown', color: '#694630' },
  { id: 'red', name: 'Red', color: '#a5302d' },
  { id: 'orange', name: 'Orange', color: '#c4652f' },
  { id: 'mustard', name: 'Mustard', color: '#c1902f' },
  { id: 'olive', name: 'Olive', color: '#6d6b3a' },
  { id: 'green', name: 'Green', color: '#3f6c4c' },
  { id: 'teal', name: 'Teal', color: '#2b7074' },
  { id: 'blue', name: 'Blue', color: '#4871a5' },
  { id: 'navy', name: 'Navy', color: '#29364f' },
  { id: 'purple', name: 'Purple', color: '#6a4a86' },
  { id: 'pink', name: 'Pink', color: '#cc8194' },
] as const

export const GLASSES = [
  { id: 'round', name: 'Round' },
  { id: 'square', name: 'Square' },
  { id: 'sun', name: 'Sunglasses' },
] as const

/** Any of them goes with any look. */
export const GENDERS = [
  { id: 'woman', name: 'Woman' },
  { id: 'man', name: 'Man' },
  { id: 'nonbinary', name: 'Non-binary' },
] as const

/** Steps up or down from the size someone was scanned in. */
export const MAX_SIZE = 3

const oneOf = <Id extends string>(list: ReadonlyArray<{ id: Id }>) =>
  v.union(...list.map(({ id }) => v.literal(id)))
const orOriginal = <Id extends string>(list: ReadonlyArray<{ id: Id }>) =>
  v.nullable(oneOf(list))

/** Who a player is. Null keeps the colors someone was photographed with. */
export const lookValidator = v.object({
  /** Null if they would rather not say. */
  gender: orOriginal(GENDERS),
  person: oneOf(PEOPLE),
  /** Whose clothes they wear. */
  outfit: oneOf(PEOPLE),
  skin: orOriginal(SKIN_COLORS),
  eyes: orOriginal(EYE_COLORS),
  hair: orOriginal(HAIR_COLORS),
  top: orOriginal(CLOTHES_COLORS),
  bottom: orOriginal(CLOTHES_COLORS),
  shoes: orOriginal(CLOTHES_COLORS),
  glasses: orOriginal(GLASSES),
  height: v.number(),
  width: v.number(),
})
export type Look = Infer<typeof lookValidator>

/** The tunic is cut for the headscarf that goes over it. */
export function fits(outfit: PersonId, person: PersonId) {
  if (outfit === person) return true
  const buildOf = (id: PersonId) => PEOPLE.find((one) => one.id === id)!.build
  return outfit !== 'headscarf' && buildOf(outfit) === buildOf(person)
}

const isSize = (steps: number) =>
  Number.isInteger(steps) && Math.abs(steps) <= MAX_SIZE

/** What the types cannot say about a look that someone sends. */
export const isWearable = ({ person, outfit, height, width }: Look) =>
  fits(outfit, person) && isSize(height) && isSize(width)

/** Someone exactly as they were photographed. */
export const asScanned = (person: PersonId): Look => ({
  gender: null,
  person,
  outfit: person,
  skin: null,
  eyes: null,
  hair: null,
  top: null,
  bottom: null,
  shoes: null,
  glasses: null,
  height: 0,
  width: 0,
})
const FIRST = asScanned('short')
const SECOND = asScanned('ponytail')

/** Stands in for players who have not chosen yet, one unlike the other. */
export const defaultLook = (place: 0 | 1) => (place ? SECOND : FIRST)

const pick = <T>(list: ReadonlyArray<T>) =>
  list[Math.floor(Math.random() * list.length)]
const maybe = <Id extends string>(
  list: ReadonlyArray<{ id: Id }>,
  chance: number,
) => (Math.random() < chance ? pick(list).id : null)

/** Anyone at all, in clothes that fit. */
export function randomLook(): Look {
  const person = pick(PEOPLE).id
  const size = () => pick([-2, -1, 0, 0, 1, 2])
  return {
    ...asScanned(person),
    outfit: pick(PEOPLE.filter(({ id }) => fits(id, person))).id,
    skin: maybe(SKIN_COLORS, 0.3),
    eyes: maybe(EYE_COLORS, 0.5),
    hair: maybe(HAIR_COLORS, 0.6),
    top: maybe(CLOTHES_COLORS, 0.7),
    bottom: maybe(CLOTHES_COLORS, 0.5),
    shoes: maybe(CLOTHES_COLORS, 0.4),
    glasses: maybe(GLASSES, 0.3),
    height: size(),
    width: size(),
  }
}
