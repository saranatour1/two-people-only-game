import { FOODS, TOYS } from './catalog.ts'

/** What a pet likes. Secret: the browser only hears about what it has tried. */
export type Tastes = {
  lovedFood: string
  okayFoods: Array<string>
  lovedToy: string
}

/** How many foods it puts up with, besides the one it loves. */
const FOODS_IT_PUTS_UP_WITH = 3
/** What the shops had first. Pets from that time were never asked about more. */
const FOODS_FROM_THE_START = ['kibble', 'tuna', 'stew', 'pate', 'raw', 'vet']

const pickFrom = <T>(list: ReadonlyArray<T>, random: () => number): T =>
  list[Math.floor(random() * list.length)]

/** Adds foods of `ids` until there are enough that it puts up with. */
function withEnough(
  okay: ReadonlyArray<string>,
  ids: ReadonlyArray<string>,
  random: () => number,
) {
  const all = [...okay]
  while (all.length < FOODS_IT_PUTS_UP_WITH)
    all.push(
      pickFrom(
        ids.filter((id) => !all.includes(id)),
        random,
      ),
    )
  return all
}

/**
 * What a pet likes, now that the shops have more. One that moved in before that
 * puts up with some of the new foods too. It still loves what it always did.
 */
export const withTasteForNewFoods = (
  tastes: Tastes,
  random: () => number,
): Tastes =>
  tastes.okayFoods.length >= FOODS_IT_PUTS_UP_WITH
    ? tastes
    : {
        ...tastes,
        okayFoods: withEnough(
          tastes.okayFoods,
          FOODS.map(({ id }) => id).filter(
            (id) => !FOODS_FROM_THE_START.includes(id),
          ),
          random,
        ),
      }

/** `random` gives numbers from 0 to 1, like Math.random. */
export function rollTastes(random: () => number): Tastes {
  // One of the two cheapest foods is always at least okay, so a broke house
  // can never get stuck with a pet that eats nothing it can afford.
  const safe = pickFrom(FOODS.slice(0, 2), random).id
  const lovedFood = pickFrom(FOODS, random).id
  const others = FOODS.map(({ id }) => id).filter((id) => id !== lovedFood)
  return {
    lovedFood,
    okayFoods: withEnough(safe === lovedFood ? [] : [safe], others, random),
    lovedToy: pickFrom(TOYS, random).id,
  }
}
