import { v } from 'convex/values'
import type { Infer } from 'convex/values'

/**
 * Everyone a player can be: block heads, each in a color of their own and with
 * something on top. How they are drawn is in `src/game/world/blob`.
 */
export const PEOPLE = [
  { id: 'sprout', name: 'Sprout', on: 'Leaves' },
  { id: 'drop', name: 'Drop', on: 'Tip' },
  { id: 'flop', name: 'Flop', on: 'Ears' },
  { id: 'honey', name: 'Honey', on: 'Ears' },
  { id: 'imp', name: 'Imp', on: 'Horns' },
  { id: 'moth', name: 'Moth', on: 'Feelers' },
  { id: 'toadstool', name: 'Toadstool', on: 'Cap' },
  { id: 'cloud', name: 'Cloud', on: 'Fluff' },
  { id: 'daisy', name: 'Daisy', on: 'Flower' },
  { id: 'dino', name: 'Dino', on: 'Spikes' },
  { id: 'swirl', name: 'Swirl', on: 'Swirl' },
  { id: 'tuft', name: 'Tuft', on: 'Hair' },
  { id: 'pear', name: 'Pear', on: 'Stem' },
  { id: 'star', name: 'Star', on: 'Star' },
  { id: 'bow', name: 'Bow', on: 'Bow' },
  { id: 'beanie', name: 'Beanie', on: 'Beanie' },
  { id: 'pebble', name: 'Pebble', on: null },
] as const
export type PersonId = (typeof PEOPLE)[number]['id']

export const HAIRSTYLES = [
  { id: 'bob', name: 'Bob' },
  { id: 'curtain', name: 'Curtain' },
  { id: 'messy', name: 'Messy' },
  { id: 'pony', name: 'Ponytail' },
  { id: 'buns', name: 'Buns' },
  { id: 'curls', name: 'Curls' },
  { id: 'buzz', name: 'Buzz cut' },
] as const
export type HairstyleId = (typeof HAIRSTYLES)[number]['id']

/** Everything fits everyone. `bottom` names what the second color is for. */
export const OUTFITS = [
  { id: 'none', name: 'Just me', bottom: null },
  { id: 'stripes', name: 'Striped shirt', bottom: 'Shorts' },
  { id: 'sweater', name: 'Knit sweater', bottom: 'Pants' },
  { id: 'dungarees', name: 'Dungarees', bottom: 'Dungarees' },
  { id: 'hoodie', name: 'Hoodie', bottom: 'Pants' },
  { id: 'raincoat', name: 'Raincoat', bottom: null },
  { id: 'shirt', name: 'Shirt', bottom: 'Pants' },
  { id: 'dress', name: 'Dotted dress', bottom: null },
  { id: 'cardigan', name: 'Cardigan', bottom: 'Skirt' },
  { id: 'vest', name: 'Waistcoat', bottom: 'Pants' },
  { id: 'apron', name: 'Apron', bottom: 'Apron' },
  { id: 'scarf', name: 'Scarf', bottom: null },
  { id: 'jumper', name: 'Big jumper', bottom: 'Wide pants' },
  { id: 'rollneck', name: 'Roll neck', bottom: 'Wide pants' },
  { id: 'zip', name: 'Zip hoodie', bottom: 'Cargo pants' },
  { id: 'puffer', name: 'Puffer jacket', bottom: 'Cargo pants' },
  { id: 'cosy', name: 'Cosy cardigan', bottom: 'Shorts' },
] as const
export type OutfitId = (typeof OUTFITS)[number]['id']

export const SKIN_COLORS = [
  { id: 'mint', name: 'Mint', color: '#8fd3b0' },
  { id: 'leaf', name: 'Leaf', color: '#8dbf5a' },
  { id: 'lemon', name: 'Lemon', color: '#f3d45c' },
  { id: 'apricot', name: 'Apricot', color: '#f2a65a' },
  { id: 'coral', name: 'Coral', color: '#ee7f6d' },
  { id: 'candy', name: 'Candy', color: '#f2a3bd' },
  { id: 'lilac', name: 'Lilac', color: '#b79ade' },
  { id: 'sky', name: 'Sky', color: '#83bdea' },
  { id: 'lagoon', name: 'Lagoon', color: '#4fa9ad' },
  { id: 'night', name: 'Night', color: '#5a6296' },
  { id: 'cream', name: 'Cream', color: '#f3e3c3' },
  { id: 'snow', name: 'Snow', color: '#eceff2' },
  { id: 'peach', name: 'Peach', color: '#f8d7b8' },
  { id: 'honey', name: 'Honey', color: '#e9b48c' },
  { id: 'chestnut', name: 'Chestnut', color: '#a56a43' },
  { id: 'cocoa', name: 'Cocoa', color: '#6f4530' },
] as const

export const EYE_COLORS = [
  { id: 'ink', name: 'Ink', color: '#2b2320' },
  { id: 'cocoa', name: 'Cocoa', color: '#7a4a2a' },
  { id: 'moss', name: 'Moss', color: '#4c7a45' },
  { id: 'sea', name: 'Sea', color: '#2f7fa8' },
  { id: 'plum', name: 'Plum', color: '#7d4a94' },
  { id: 'berry', name: 'Berry', color: '#b8405e' },
] as const

/** For their hair, or for whatever grows on top of those who have none. */
export const HAIR_COLORS = [
  { id: 'black', name: 'Black', color: '#3a3436' },
  { id: 'brown', name: 'Brown', color: '#7d5236' },
  { id: 'copper', name: 'Copper', color: '#c9683a' },
  { id: 'blonde', name: 'Blonde', color: '#efc970' },
  { id: 'gray', name: 'Gray', color: '#b3b0ad' },
  { id: 'white', name: 'White', color: '#f4f0e8' },
  { id: 'red', name: 'Red', color: '#d64c45' },
  { id: 'rose', name: 'Rose', color: '#ec8fa9' },
  { id: 'violet', name: 'Violet', color: '#8d6cc0' },
  { id: 'blue', name: 'Blue', color: '#4f86c6' },
  { id: 'green', name: 'Green', color: '#5fa05a' },
] as const

export const CLOTHES_COLORS = [
  { id: 'black', name: 'Black', color: '#3b3a40' },
  { id: 'gray', name: 'Gray', color: '#9a9ca0' },
  { id: 'white', name: 'White', color: '#f3efe6' },
  { id: 'sand', name: 'Sand', color: '#d8bf94' },
  { id: 'brown', name: 'Brown', color: '#85593c' },
  { id: 'red', name: 'Red', color: '#cf4540' },
  { id: 'orange', name: 'Orange', color: '#e58242' },
  { id: 'mustard', name: 'Mustard', color: '#e2ae3c' },
  { id: 'olive', name: 'Olive', color: '#8b8a4c' },
  { id: 'green', name: 'Green', color: '#548f62' },
  { id: 'teal', name: 'Teal', color: '#3a9196' },
  { id: 'blue', name: 'Blue', color: '#5b8bcb' },
  { id: 'navy', name: 'Navy', color: '#3b4c74' },
  { id: 'purple', name: 'Purple', color: '#8a63ab' },
  { id: 'pink', name: 'Pink', color: '#ea9db1' },
] as const

export const GLASSES = [
  { id: 'round', name: 'Round' },
  { id: 'square', name: 'Square' },
  { id: 'sun', name: 'Sunglasses' },
] as const

/** Steps up or down from the usual size. */
export const MAX_SIZE_STEPS = 3

const oneOf = <Id extends string>(list: ReadonlyArray<{ id: Id }>) =>
  v.union(...list.map(({ id }) => v.literal(id)))
const orOriginal = <Id extends string>(list: ReadonlyArray<{ id: Id }>) =>
  v.nullable(oneOf(list))

/** Who a player is. Null keeps the colors that a blob or an outfit comes in. */
export const lookValidator = v.object({
  person: oneOf(PEOPLE),
  outfit: oneOf(OUTFITS),
  skin: orOriginal(SKIN_COLORS),
  eyes: orOriginal(EYE_COLORS),
  hair: orOriginal(HAIR_COLORS),
  /** Looks from before there were any do not have it. */
  hairstyle: v.optional(orOriginal(HAIRSTYLES)),
  top: orOriginal(CLOTHES_COLORS),
  bottom: orOriginal(CLOTHES_COLORS),
  shoes: orOriginal(CLOTHES_COLORS),
  glasses: orOriginal(GLASSES),
  height: v.number(),
  width: v.number(),
})
export type Look = Infer<typeof lookValidator>

/**
 * Also takes older looks: of people from before everyone was a blob, with other
 * ids, and with a gender, which nobody is asked for any more.
 */
export const storedLookValidator = v.union(
  lookValidator,
  v.object({
    gender: v.optional(v.nullable(v.string())),
    person: v.string(),
    outfit: v.string(),
    skin: v.nullable(v.string()),
    eyes: v.nullable(v.string()),
    hair: v.nullable(v.string()),
    top: v.nullable(v.string()),
    bottom: v.nullable(v.string()),
    shoes: v.nullable(v.string()),
    glasses: v.nullable(v.string()),
    height: v.number(),
    width: v.number(),
  }),
)
type StoredLook = Infer<typeof storedLookValidator>

/** Null for one of those, as if they had not chosen yet. */
export function blobLook(stored: StoredLook | undefined): Look | null {
  if (!PEOPLE.some(({ id }) => id === stored?.person)) return null
  const { gender: _gender, ...look } = stored as StoredLook & {
    gender?: string | null
  }
  // Their ids have not changed since there are blobs.
  return look as Look
}

const isSize = (steps: number) =>
  Number.isInteger(steps) && Math.abs(steps) <= MAX_SIZE_STEPS

/** What the types cannot say about a look that someone sends. */
export const isWearable = ({ height, width }: Look) =>
  isSize(height) && isSize(width)

/** Someone in the colors they come in. */
export const inOriginalColors = (person: PersonId, outfit: OutfitId): Look => ({
  person,
  outfit,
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
const FIRST_LOOK = inOriginalColors('sprout', 'stripes')
const SECOND_LOOK = inOriginalColors('flop', 'dungarees')

/** Stands in for players who have not chosen yet, one unlike the other. */
export const defaultLook = (place: 0 | 1) => (place ? SECOND_LOOK : FIRST_LOOK)

const pick = <T>(list: ReadonlyArray<T>) =>
  list[Math.floor(Math.random() * list.length)]
const maybe = <Id extends string>(
  list: ReadonlyArray<{ id: Id }>,
  chance: number,
) => (Math.random() < chance ? pick(list).id : null)

/** Anyone at all, in anything. */
export function randomLook(): Look {
  const size = () => pick([-2, -1, 0, 0, 1, 2])
  return {
    ...inOriginalColors(pick(PEOPLE).id, pick(OUTFITS).id),
    skin: maybe(SKIN_COLORS, 0.6),
    eyes: maybe(EYE_COLORS, 0.4),
    hair: maybe(HAIR_COLORS, 0.5),
    hairstyle: maybe(HAIRSTYLES, 0.6),
    top: maybe(CLOTHES_COLORS, 0.7),
    bottom: maybe(CLOTHES_COLORS, 0.5),
    shoes: maybe(CLOTHES_COLORS, 0.4),
    glasses: maybe(GLASSES, 0.25),
    height: size(),
    width: size(),
  }
}
