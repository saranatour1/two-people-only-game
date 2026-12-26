import type { learned as rows } from '../rows/learned.ts'
import { definePart } from './part.ts'

export const learned = definePart<Array<string>, typeof rows>({
  empty: () => [],
  toRows: (items) => ({ item: items.map((itemId) => ({ itemId })) }),
  fromRows: ({ item }) => item.map(({ itemId }) => itemId),
})
