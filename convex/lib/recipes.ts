import { belongs, cookedName, dishOf, ideaFor, isRecipe } from './cooking.ts'
import { FOOD, isCaught, isFood, stockOf, withStock } from './kitchen.ts'
import type { FoodId, Kitchen } from './kitchen.ts'

/** What the game says about the food in the pan. */

const listFormat = new Intl.ListFormat('en', { type: 'conjunction' })
export const named = (foods: ReadonlyArray<string>) =>
  listFormat.format(
    foods.map((id) => (isFood(id) ? FOOD[id].name.toLowerCase() : id)),
  )

/** Where to get what is not at home: out of the shop, or out of the river. */
function whereToGet(foods: ReadonlyArray<string>) {
  const sold = foods.filter((id) => !isCaught(id))
  if (sold.length === foods.length) return `The supermarket has ${named(sold)}`
  const fish = foods.includes('salmon') ? 'a salmon' : 'a fish'
  return `Catch ${fish} in the Böhme${sold.length > 0 ? ` and buy ${named(sold)}` : ''}`
}

/** What to do next, such as "Add milk for Rührei." */
export function tipFor(kitchen: Kitchen, foods: ReadonlyArray<string>) {
  const idea = ideaFor(
    foods,
    (id) => isFood(id) && stockOf(kitchen, id) > 0,
    kitchen.learned,
  )
  const isAtHome = idea !== null && idea.toBuy.length === 0
  const next = idea && `${named(idea.missing)} for ${cookedName(idea.id)}.`
  if (isRecipe(foods))
    return `That makes ${cookedName(dishOf(foods))}.${isAtHome ? ` Or add ${next}` : ''}`
  if (!idea) return 'No recipe has all of that. Take it out again.'
  if (!isAtHome) return `${whereToGet(idea.toBuy)} for ${cookedName(idea.id)}.`
  return `${foods.length > 0 ? 'Add' : 'Put in'} ${next}`
}

/** Why something stays out of the pan. Null if it may go in. */
export function whyNot(
  kitchen: Kitchen,
  foods: ReadonlyArray<string>,
  food: string,
) {
  if (foods.includes(food)) return `There is ${named([food])} in it already.`
  const after = [...foods, food]
  if (belongs(after, kitchen.learned ?? [])) return null
  return belongs(after)
    ? `You have no recipe with ${named(after)} yet. The cookbook knows how to get one.`
    : `No recipe has ${named([food])} with ${named(foods)}. ${tipFor(kitchen, foods)}`
}

/** Puts whatever of an armful belongs together in the pan, and keeps the rest. */
export function addAll(
  kitchen: Kitchen,
  foods: ReadonlyArray<string>,
  more: ReadonlyArray<FoodId>,
) {
  let after = kitchen
  let why: string | null = null
  const added: Array<FoodId> = []
  const left: Array<FoodId> = []
  for (const food of more) {
    const reason =
      whyNot(after, [...foods, ...added], food) ??
      (stockOf(after, food) < 1 ? 'That is all gone.' : null)
    if (reason) {
      why ??= reason
      left.push(food)
    } else {
      after = withStock(after, food, -1)
      added.push(food)
    }
  }
  return { kitchen: after, added, left, why }
}
