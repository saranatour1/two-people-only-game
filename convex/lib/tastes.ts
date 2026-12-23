import { FOODS, TOYS } from './catalog.ts'

/** What a pet likes. Secret: the browser only hears about what it has tried. */
export type Tastes = {
  lovedFood: string
  okayFoods: Array<string>
  lovedToy: string
}

/** `random` gives numbers from 0 to 1, like Math.random. */
export function rollTastes(random: () => number): Tastes {
  const pick = <T>(list: ReadonlyArray<T>): T =>
    list[Math.floor(random() * list.length)]
  // One of the two cheapest foods is always at least okay, so a broke house
  // can never get stuck with a pet that eats nothing it can afford.
  const [cheapA, cheapB] = FOODS
  const safe = pick([cheapA, cheapB]).id
  const lovedFood = pick(FOODS).id
  const others = FOODS.map((food) => food.id).filter(
    (id) => id !== lovedFood && id !== safe,
  )
  return {
    lovedFood,
    okayFoods: [safe, pick(others)].filter((id) => id !== lovedFood),
    lovedToy: pick(TOYS).id,
  }
}
