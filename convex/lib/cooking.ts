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

export const MAX_IN_PAN = 4
export const DONE_MS = 30 * SECOND
export const BURNT_MS = 90 * SECOND
/** After this long the stove gives up by itself, and the smoke clears. */
export const OFF_MS = 180 * SECOND
/** Stirring all the time does not help. */
export const STIR_EVERY_MS = 6 * SECOND
/** So often makes it perfect. */
export const ENOUGH_STIRS = 2

export type Stage = 'cold' | 'cooking' | 'done' | 'burnt' | 'out'
export function stageOf(pan: Pan | undefined, now: number): Stage {
  if (!pan?.hotAt) return 'cold'
  const since = now - pan.hotAt
  if (since < DONE_MS) return 'cooking'
  if (since < BURNT_MS) return 'done'
  return since < OFF_MS ? 'burnt' : 'out'
}

type Recipe = {
  name: string
  /** All of these have to be in it. */
  needs: ReadonlyArray<string>
  /** And of the rest only these may. Butter is always fine. */
  allows?: ReadonlyArray<string>
}
/** The first one that fits is what you get. */
export const DISHES_COOKED = {
  pancakes: {
    name: 'Pfannkuchen',
    needs: ['egg', 'milk', 'flour'],
    allows: ['ham', 'cheese'],
  },
  frenchToast: { name: 'Arme Ritter', needs: ['bread', 'egg', 'milk'] },
  scrambled: {
    name: 'Rührei',
    needs: ['egg', 'milk'],
    allows: ['ham', 'cheese', 'onion', 'tomato'],
  },
  spaetzle: {
    name: 'Käsespätzle',
    needs: ['noodles', 'cheese'],
    allows: ['onion', 'ham', 'milk'],
  },
  pasta: {
    name: 'Nudeln mit Tomatensoße',
    needs: ['noodles', 'tomato'],
    allows: ['onion', 'cheese', 'ham'],
  },
  noodles: { name: 'Butternudeln', needs: ['noodles', 'butter'] },
  potatoes: {
    name: 'Bratkartoffeln',
    needs: ['potato'],
    allows: ['onion', 'ham', 'egg', 'cheese'],
  },
  toast: {
    name: 'Käsetoast',
    needs: ['bread', 'cheese'],
    allows: ['ham', 'tomato', 'onion'],
  },
  fried: {
    name: 'Spiegelei',
    needs: ['egg'],
    allows: ['ham', 'tomato', 'cheese', 'onion', 'bread'],
  },
  leftovers: { name: 'Resteessen', needs: [] },
} as const satisfies Record<string, Recipe>
export type CookedId = keyof typeof DISHES_COOKED
const COOKED_IDS = Object.keys(DISHES_COOKED) as Array<CookedId>
export const isCooked = (id: string): id is CookedId =>
  Object.hasOwn(DISHES_COOKED, id)

/** Recipes that nothing in the pan spoils, and what each of them still needs. */
const possible = (foods: ReadonlyArray<string>) =>
  COOKED_IDS.flatMap((id) => {
    const { needs, allows = [] }: Recipe = DISHES_COOKED[id]
    const fine = [...needs, ...allows, 'butter']
    return needs.length > 0 && foods.every((food) => fine.includes(food))
      ? [{ id, missing: needs.filter((food) => !foods.includes(food)) }]
      : []
  })

/** What it will be with what is in it now. */
export const dishOf = (foods: ReadonlyArray<string>): CookedId =>
  possible(foods).find(({ missing }) => missing.length === 0)?.id ?? 'leftovers'

/** The dish that is closest, if you have at home what it still needs. */
export function ideaFor(
  foods: ReadonlyArray<string>,
  hasIt: (food: string) => boolean,
): { id: CookedId; missing: ReadonlyArray<string> } | null {
  if (foods.length > 0 && dishOf(foods) !== 'leftovers') return null
  return (
    possible(foods)
      .filter(
        ({ missing }) =>
          foods.length + missing.length <= MAX_IN_PAN && missing.every(hasIt),
      )
      .sort((one, other) => one.missing.length - other.missing.length)
      .at(0) ?? null
  )
}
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

export const canStir = (pan: Pan, now: number) =>
  stageOf(pan, now) === 'cooking' &&
  now - (pan.stirredAt ?? pan.hotAt!) >= STIR_EVERY_MS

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
