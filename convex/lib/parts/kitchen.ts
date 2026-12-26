import type { kitchen as rows } from '../rows/kitchen.ts'
import type { Kitchen } from '../kitchen.ts'
import { countRows, countsFrom, inOrder } from './lists.ts'
import { definePart } from './part.ts'

export const kitchen = definePart<Kitchen, typeof rows>({
  toRows: ({
    stock,
    bag,
    away,
    table = [],
    pan,
    meal,
    learned = [],
    dirty,
    greasy,
    bowl,
    said,
  }) => ({
    stock: countRows(stock),
    bag: countRows(bag),
    petFood: countRows(away),
    onTable: table.map((itemId, position) => ({ itemId, position })),
    inPan: pan?.in.map((itemId, position) => ({ itemId, position })),
    state: {
      hasDirtyPlates: dirty,
      isPanGreasy: greasy,
      panHotAt: pan?.hotAt,
      panStirs: pan?.stirs,
      panStirredAt: pan?.stirredAt,
      isBowlClean: bowl?.clean,
      bowlFilledAt: bowl?.fullAt,
    },
    meal: meal && {
      name: meal.dish,
      how: meal.how,
      isServed: meal.served,
      emptyPlates: meal.eaten ?? [],
    },
    recipe: learned.map((name) => ({ name })),
    news: said && { text: said.text, happenedAt: said.at },
  }),
  fromRows: ({
    stock: foodInStock,
    bag: foodInBag,
    petFood: petFoodPutAway,
    onTable: thingOnTable,
    inPan: foodInPan,
    state: [now],
    meal: [meal],
    recipe: knownRecipe,
    news: [news],
  }) => {
    const pan = {
      in: inOrder(foodInPan).map(({ itemId }) => itemId),
      hotAt: now?.panHotAt,
      stirs: now?.panStirs,
      stirredAt: now?.panStirredAt,
    }
    const bowl = { clean: now?.isBowlClean, fullAt: now?.bowlFilledAt }
    const hasPan =
      pan.in.length > 0 ||
      pan.hotAt !== undefined ||
      pan.stirs !== undefined ||
      pan.stirredAt !== undefined
    const hasBowl = bowl.clean !== undefined || bowl.fullAt !== undefined
    return {
      stock: countsFrom(foodInStock),
      bag: countsFrom(foodInBag),
      away: countsFrom(petFoodPutAway),
      table: inOrder(thingOnTable).map(({ itemId }) => itemId),
      pan: hasPan ? pan : undefined,
      meal: meal && {
        dish: meal.name,
        how: meal.how,
        served: meal.isServed,
        eaten: meal.emptyPlates,
      },
      learned: knownRecipe.map(({ name }) => name),
      dirty: now?.hasDirtyPlates,
      greasy: now?.isPanGreasy,
      bowl: hasBowl ? bowl : undefined,
      said: news && { text: news.text, at: news.happenedAt },
    }
  },
})
