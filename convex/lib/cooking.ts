import { v } from 'convex/values'
import type { Infer } from 'convex/values'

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
export const OFF_MS = 180 * SECOND
/** How long it takes to stir through all of it once. */
export const STIR_MS = 2 * SECOND
/** So often makes it perfect. */
export const ENOUGH_STIRS = 3

export type Stage = 'cold' | 'cooking' | 'done' | 'burnt' | 'out'
export function stageOf(pan: Pan | undefined, now: number): Stage {
  if (!pan?.hotAt) return 'cold'
  const since = now - pan.hotAt
  if (since < DONE_MS) return 'cooking'
  if (since < BURNT_MS) return 'done'
  return since < OFF_MS ? 'burnt' : 'out'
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
  potatoes: { name: 'Bratkartoffeln', needs: ['potato', 'onion', 'ham'] },
  /** Only from before there were recipes. Nobody can cook it any more. */
  leftovers: { name: 'Resteessen', needs: [] },
} as const satisfies Record<
  string,
  { name: string; needs: ReadonlyArray<string> }
>
export type CookedId = keyof typeof DISHES_COOKED
const COOKED_IDS = Object.keys(DISHES_COOKED) as Array<CookedId>
export const isCooked = (id: string): id is CookedId =>
  Object.hasOwn(DISHES_COOKED, id)

/** Every recipe that has all of these in it, and what each of them still needs. */
function possible(foods: ReadonlyArray<string>) {
  const once = new Set(foods)
  return COOKED_IDS.flatMap((id) => {
    const needs: ReadonlyArray<string> = DISHES_COOKED[id].needs
    return needs.length > 0 &&
      once.size === foods.length &&
      foods.every((food) => needs.includes(food))
      ? [{ id, missing: needs.filter((food) => !once.has(food)) }]
      : []
  })
}

/** Whether something can still become of it. */
export const belongs = (foods: ReadonlyArray<string>) =>
  possible(foods).length > 0

/** What it will be with what is in it now. */
export const dishOf = (foods: ReadonlyArray<string>): CookedId =>
  possible(foods).find(({ missing }) => missing.length === 0)?.id ?? 'leftovers'
export const isRecipe = (foods: ReadonlyArray<string>) =>
  dishOf(foods) !== 'leftovers'

/** What to make of it next. Best is what you have at home, then what is quick. */
export const ideaFor = (
  foods: ReadonlyArray<string>,
  hasIt: (food: string) => boolean,
) =>
  possible(foods)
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
export function finished(pan: Pan, now: number): Meal {
  const stage = stageOf(pan, now)
  const how: How =
    stage === 'cooking' || stage === 'cold'
      ? 'raw'
      : stage !== 'done'
        ? 'burnt'
        : (pan.stirs ?? 0) >= ENOUGH_STIRS
          ? 'perfect'
          : 'good'
  return { dish: dishOf(pan.in), how }
}

/** Once around the pan counts, a little early too, since messages take a while. */
export const canStir = (pan: Pan, now: number) =>
  stageOf(pan, now) === 'cooking' &&
  now - (pan.stirredAt ?? pan.hotAt!) >= STIR_MS * 0.8

/** What it does to whoever eats it. Raw and burnt food fills you up, barely. */
export const DOES: Record<How, { health: number; energy: number }> = {
  perfect: { health: 25, energy: 25 },
  good: { health: 18, energy: 20 },
  raw: { health: 0, energy: 6 },
  burnt: { health: 0, energy: 4 },
}
/** On top of that, for eating it like civilised people. */
export const AT_A_SET_TABLE = 5

type Eater = string
/** What the diary remembers a dinner for two by. */
export function review(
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
