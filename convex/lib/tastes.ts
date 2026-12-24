import { FOODS, TOYS } from './catalog.ts'

export type Tastes = {
  lovedFood: string
  okayFoods: Array<string>
  lovedToy: string
}

const FOODS_IT_PUTS_UP_WITH = 3
const FOODS_FROM_THE_START = ['kibble', 'tuna', 'stew', 'pate', 'raw', 'vet']

const pickFrom = <T>(list: ReadonlyArray<T>, random: () => number): T =>
  list[Math.floor(random() * list.length)]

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

export function rollTastes(random: () => number): Tastes {
  const safe = pickFrom(FOODS.slice(0, 2), random).id
  const lovedFood = pickFrom(FOODS, random).id
  const others = FOODS.map(({ id }) => id).filter((id) => id !== lovedFood)
  return {
    lovedFood,
    okayFoods: withEnough(safe === lovedFood ? [] : [safe], others, random),
    lovedToy: pickFrom(TOYS, random).id,
  }
}
