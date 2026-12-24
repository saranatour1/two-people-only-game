import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import { steadyRandom } from './fishing.ts'

/** What becomes of food in a pan. Everything follows from when it got hot. */

const SECOND = 1_000

export const panValidator = v.object({
  /** Food, in the order it went in. */
  in: v.array(v.string()),
  /** When the stove went on. Missing while it is off. */
  hotAt: v.optional(v.number()),
  /** How often somebody stirred, and when they last did. */
  stirs: v.optional(v.number()),
  stirredAt: v.optional(v.number()),
})
export type Pan = Infer<typeof panValidator>

export const DONE_MS = 30 * SECOND
export const BURNT_MS = 90 * SECOND
/** After this long the stove gives up by itself, and the smoke clears. */
export const STOVE_GIVES_UP_AFTER_MS = 180 * SECOND
/** How long it takes to stir through all of it once. */
export const STIR_ONCE_TAKES_MS = 2 * SECOND
/** So often makes it perfect. */
export const STIRS_FOR_PERFECT = 3

export type Stage = 'cold' | 'cooking' | 'done' | 'burnt' | 'out'
export function stageOf(pan: Pan | undefined, now: number): Stage {
  if (!pan?.hotAt) return 'cold'
  const since = now - pan.hotAt
  if (since < DONE_MS) return 'cooking'
  if (since < BURNT_MS) return 'done'
  return since < STOVE_GIVES_UP_AFTER_MS ? 'burnt' : 'out'
}

/** What teaches you two another dish. Perfect dishes go by their own name. */
export const LESSONS = {
  pancakes: 'Stir Pfannkuchen until they are perfect.',
  potatoes: 'Stir Bratkartoffeln until they are perfect.',
  noodles: 'Stir Butternudeln until they are perfect.',
  roast: 'Stir Röstkartoffeln until they are perfect.',
  mash: 'Stir Kartoffelpüree until it is perfect.',
  lap: 'Let your pet pick a lap in the evening.',
  bath: 'Give your pet a bath.',
  walk: 'Take your pet for a walk.',
  trash: 'Take the trash out.',
  chore: 'Lose a game over a chore, then do the chore.',
  bowl: 'Bring Grandma her bowl back, washed.',
  candle: 'Eat together at a set table with a candle.',
  doner: 'Eat a döner.',
  favour: 'Do somebody in town a favour.',
  bench: 'Sit on a bench together in the Tiergarten.',
  ride: 'Ride the roller coaster together.',
  married: 'Eat together once you are married.',
} as const
export type Lesson = keyof typeof LESSONS

type Recipe = {
  name: string
  needs: ReadonlyArray<string>
  /** Without it, everybody knows how to make this. */
  after?: Lesson
  /** Cooked for the one that does not pay rent. */
  pet?: true
}
/** What goes into each dish: one of each of these, and nothing else. */
export const DISHES_COOKED = {
  fried: { name: 'Spiegelei', needs: ['egg', 'butter'] },
  scrambled: { name: 'Rührei', needs: ['egg', 'milk'] },
  noodles: { name: 'Butternudeln', needs: ['noodles', 'butter'] },
  toast: { name: 'Käsetoast', needs: ['bread', 'cheese'] },
  pancakes: { name: 'Pfannkuchen', needs: ['egg', 'milk', 'flour'] },
  frenchToast: { name: 'Arme Ritter', needs: ['egg', 'milk', 'bread'] },
  pasta: {
    name: 'Nudeln mit Tomatensoße',
    needs: ['noodles', 'tomato', 'onion'],
  },
  spaetzle: { name: 'Käsespätzle', needs: ['noodles', 'cheese', 'onion'] },
  boiled: { name: 'Salzkartoffeln', needs: ['potato'] },
  roast: { name: 'Röstkartoffeln', needs: ['potato', 'butter'] },
  mash: { name: 'Kartoffelpüree', needs: ['potato', 'butter', 'milk'] },
  potatoes: { name: 'Bratkartoffeln', needs: ['potato', 'onion', 'ham'] },
  schmarrn: {
    name: 'Kaiserschmarrn',
    needs: ['egg', 'milk', 'flour', 'butter'],
    after: 'pancakes',
  },
  farmers: {
    name: 'Bauernfrühstück',
    needs: ['potato', 'onion', 'ham', 'egg'],
    after: 'potatoes',
  },
  hamNoodles: {
    name: 'Schinkennudeln',
    needs: ['noodles', 'ham', 'egg'],
    after: 'noodles',
  },
  flammkuchen: {
    name: 'Flammkuchen',
    needs: ['flour', 'onion', 'ham'],
    after: 'candle',
  },
  menemen: {
    name: 'Menemen',
    needs: ['egg', 'tomato', 'onion'],
    after: 'doner',
  },
  puffer: {
    name: 'Kartoffelpuffer',
    needs: ['potato', 'egg', 'flour'],
    after: 'favour',
  },
  gratin: {
    name: 'Kartoffelgratin',
    needs: ['potato', 'milk', 'cheese'],
    after: 'roast',
  },
  potatoSoup: {
    name: 'Kartoffelsuppe',
    needs: ['potato', 'onion', 'milk'],
    after: 'mash',
  },
  omelette: {
    name: 'Käseomelett',
    needs: ['egg', 'butter', 'cheese'],
    after: 'lap',
  },
  milkNoodles: {
    name: 'Milchnudeln',
    needs: ['noodles', 'milk', 'butter'],
    after: 'bath',
  },
  onionTart: {
    name: 'Zwiebelkuchen',
    needs: ['flour', 'onion', 'egg'],
    after: 'walk',
  },
  bake: {
    name: 'Nudelauflauf',
    needs: ['noodles', 'ham', 'cheese'],
    after: 'trash',
  },
  strammerMax: {
    name: 'Strammer Max',
    needs: ['bread', 'ham', 'egg'],
    after: 'chore',
  },
  potatoSalad: {
    name: 'Kartoffelsalat',
    needs: ['potato', 'egg', 'onion'],
    after: 'bowl',
  },
  tomatoToast: {
    name: 'Tomatenbrot',
    needs: ['bread', 'tomato', 'cheese'],
    after: 'bench',
  },
  schmalzkuchen: {
    name: 'Schmalzkuchen',
    needs: ['flour', 'milk', 'butter'],
    after: 'ride',
  },
  weddingSoup: {
    name: 'Hochzeitssuppe',
    needs: ['egg', 'noodles', 'onion'],
    after: 'married',
  },
  salmon: { name: 'Gebratener Lachs', needs: ['salmon', 'butter'] },
  salmonNoodles: {
    name: 'Lachsnudeln',
    needs: ['salmon', 'noodles', 'milk'],
  },
  backfisch: { name: 'Backfisch', needs: ['fish', 'flour', 'egg'] },
  fishSoup: { name: 'Fischsuppe', needs: ['fish', 'potato', 'onion'] },
  sausages: { name: 'Bratwurst mit Sauerkraut', needs: ['sausage', 'kraut'] },
  currywurst: { name: 'Currywurst', needs: ['sausage', 'tomato', 'onion'] },
  mushrooms: { name: 'Pilzpfanne', needs: ['mushroom', 'onion', 'butter'] },
  risotto: { name: 'Pilzrisotto', needs: ['rice', 'mushroom', 'cheese'] },
  ricePudding: { name: 'Milchreis', needs: ['rice', 'milk'] },
  lentilSoup: { name: 'Linsensuppe', needs: ['lentils', 'carrot', 'onion'] },
  lentilNoodles: {
    name: 'Linsen mit Spätzle',
    needs: ['lentils', 'sausage', 'noodles'],
  },
  carrotStew: { name: 'Möhreneintopf', needs: ['carrot', 'potato', 'sausage'] },
  applePancakes: {
    name: 'Apfelpfannkuchen',
    needs: ['apple', 'egg', 'milk', 'flour'],
  },
  quarkBalls: { name: 'Quarkbällchen', needs: ['quark', 'egg', 'flour'] },
  quarkPotatoes: {
    name: 'Pellkartoffeln mit Quark',
    needs: ['potato', 'quark'],
  },
  petMash: { name: 'Fischbrei', needs: ['fish', 'potato'], pet: true },
  petSalmon: { name: 'Lachsschmaus', needs: ['salmon', 'egg'], pet: true },
  petTreats: { name: 'Käseleckerli', needs: ['flour', 'cheese'], pet: true },
  /** Only from before there were recipes. Nobody can cook it any more. */
  leftovers: { name: 'Resteessen', needs: [] },
} as const satisfies Record<string, Recipe>
export type CookedId = keyof typeof DISHES_COOKED
const COOKED_IDS = Object.keys(DISHES_COOKED) as Array<CookedId>
export const isCooked = (id: string): id is CookedId =>
  Object.hasOwn(DISHES_COOKED, id)

/** The dishes that a flat has learned, on top of those that everybody knows. */
export type Learned = ReadonlyArray<string>

export const COOKBOOK = COOKED_IDS.filter((id) => id !== 'leftovers').map(
  (id): Recipe & { id: CookedId } => ({ id, ...DISHES_COOKED[id] }),
)
export const taughtBy = (lesson: string) =>
  COOKBOOK.find(({ after }) => after === lesson)
export const isKnown = (
  { id, after }: { id: string; after?: Lesson },
  learned: Learned = [],
) => !after || learned.includes(id)

/** Whether it was cooked for the pet. */
export const isForPet = (id: string) =>
  isCooked(id) && (DISHES_COOKED[id] as Recipe).pet === true
export const PET_DISHES = COOKED_IDS.filter(isForPet)

/** Every recipe that has all of these in it, and what each of them still needs. */
function recipesWith(foods: ReadonlyArray<string>, learned?: Learned) {
  const once = new Set(foods)
  return COOKBOOK.flatMap(({ needs, ...recipe }) => {
    const { id } = recipe
    return (learned === undefined || isKnown(recipe, learned)) &&
      once.size === foods.length &&
      foods.every((food) => needs.includes(food))
      ? [{ id, missing: needs.filter((food) => !once.has(food)) }]
      : []
  })
}

/** Whether something can still become of it, with these or with all recipes. */
export const canBecomeDish = (
  foods: ReadonlyArray<string>,
  learned?: Learned,
) => recipesWith(foods, learned).length > 0

/** What it will be with what is in it now. */
export const dishOf = (foods: ReadonlyArray<string>): CookedId =>
  recipesWith(foods).find(({ missing }) => missing.length === 0)?.id ??
  'leftovers'
export const isRecipe = (foods: ReadonlyArray<string>) =>
  dishOf(foods) !== 'leftovers'

/** What to make of it next. Best is what you have at home, then what is quick. */
export const suggestDish = (
  foods: ReadonlyArray<string>,
  hasIt: (food: string) => boolean,
  learned: Learned = [],
) =>
  recipesWith(foods, learned)
    .filter(({ missing }) => missing.length > 0)
    .map((idea) => ({
      ...idea,
      toBuy: idea.missing.filter((id) => !hasIt(id)),
    }))
    .sort(
      (one, other) =>
        one.toBuy.length - other.toBuy.length ||
        one.missing.length - other.missing.length,
    )
    .at(0) ?? null
export const cookedName = (id: string) =>
  isCooked(id) ? DISHES_COOKED[id].name : DISHES_COOKED.leftovers.name

const howValidator = v.union(
  v.literal('raw'),
  v.literal('good'),
  v.literal('perfect'),
  v.literal('burnt'),
)
export type How = Infer<typeof howValidator>
export const mealValidator = v.object({
  dish: v.string(),
  how: howValidator,
  /** On the table, and not on the stove or in somebody's hands. */
  served: v.optional(v.boolean()),
  /** Which of the two places have eaten theirs. */
  eaten: v.optional(v.array(v.number())),
})
export type Meal = Infer<typeof mealValidator>
export const PORTIONS = 2

/** Off the heat. How it turned out depends on when, and on who stirred. */
export function mealFromPan(pan: Pan, now: number): Meal {
  const stage = stageOf(pan, now)
  const how: How =
    stage === 'cooking' || stage === 'cold'
      ? 'raw'
      : stage !== 'done'
        ? 'burnt'
        : (pan.stirs ?? 0) >= STIRS_FOR_PERFECT
          ? 'perfect'
          : 'good'
  return { dish: dishOf(pan.in), how }
}

/** Once around the pan counts, a little early too, since messages take a while. */
export const canStir = (pan: Pan, now: number) =>
  stageOf(pan, now) === 'cooking' &&
  now - (pan.stirredAt ?? pan.hotAt!) >= STIR_ONCE_TAKES_MS * 0.8

/** So much fuller is the pet afterwards. Raw fish is a snack next to this. */
export const PAN_FILLS_PET = { loved: 60, ate: 40 } as const
/**
 * What a pet makes of a pan that was cooked for it. It has a favourite of its
 * own, forgives nothing that is black, and nobody ever finds out why.
 */
export function petVerdictOnMeal(flat: string, { dish, how }: Meal) {
  if (how === 'burnt' || how === 'raw') return 'refused'
  const favourite =
    PET_DISHES[Math.floor(steadyRandom(flat) * PET_DISHES.length)]
  return how === 'perfect' || dish === favourite ? 'loved' : 'ate'
}

/** What it does to whoever eats it. Raw and burnt food fills you up, barely. */
export const MEAL_DOES: Record<How, { health: number; energy: number }> = {
  perfect: { health: 25, energy: 25 },
  good: { health: 18, energy: 20 },
  raw: { health: 0, energy: 6 },
  burnt: { health: 0, energy: 4 },
}
/** On top of that, for eating it like civilised people. */
export const SET_TABLE_BONUS = 5

type Eater = string
/** What the diary remembers a dinner for two by. */
export function dinnerReview(
  [one, other]: readonly [Eater, Eater],
  { dish, how }: Meal,
  { set, candle }: { set: boolean; candle: boolean },
): string {
  const what = cookedName(dish)
  if (how === 'burnt')
    return `${one} and ${other} ate burnt ${what}. Nobody said anything.`
  if (how === 'raw')
    return `${one} and ${other} ate ${what} that was still thinking about it.`
  if (candle) return `${one} and ${other} had ${what} by candlelight.`
  if (set) return `${one} and ${other} had ${what} at a set table.`
  return `${one} and ${other} had ${what} straight out of the pan.`
}
