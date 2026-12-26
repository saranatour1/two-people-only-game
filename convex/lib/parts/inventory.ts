import type { inventory as rows } from '../rows/inventory.ts'
import { countRows, countsFrom } from './lists.ts'
import { definePart } from './part.ts'

export const inventory = definePart<Record<string, number>, typeof rows>({
  empty: () => ({}),
  toRows: (counts) => ({ item: countRows(counts) }),
  fromRows: ({ item }) => countsFrom(item),
})
