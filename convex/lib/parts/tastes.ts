import type { tastes as rows } from '../rows/tastes.ts'
import type { Tastes } from '../things.ts'
import { definePart } from './part.ts'

export const tastes = definePart<Tastes, typeof rows>({
  toRows: ({ lovedFood, okayFoods, lovedToy }) => ({
    lovedFood: { itemId: lovedFood },
    okayFood: okayFoods.map((itemId) => ({ itemId })),
    lovedToy: { itemId: lovedToy },
  }),
  fromRows: ({ lovedFood: [food], okayFood, lovedToy: [toy] }) => ({
    lovedFood: food?.itemId ?? '',
    okayFoods: okayFood.map(({ itemId }) => itemId),
    lovedToy: toy?.itemId ?? '',
  }),
})
