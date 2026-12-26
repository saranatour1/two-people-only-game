import type { mat as rows } from '../rows/mat.ts'
import { definePart } from './part.ts'

export const mat = definePart<{ fromFlat: number } | undefined, typeof rows>({
  toRows: (box) => ({ box: box && { fromFlat: box.fromFlat } }),
  fromRows: ({ box: [box] }) => box && { fromFlat: box.fromFlat },
})
