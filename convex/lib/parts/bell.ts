import type { bell as rows } from '../rows/bell.ts'
import { definePart } from './part.ts'

type Bell = { fromFlat: number; at: number }

export const bell = definePart<Bell | undefined, typeof rows>({
  toRows: (value) => ({
    ring: value && { fromFlat: value.fromFlat, rangAt: value.at },
  }),
  fromRows: ({ ring: [ring] }) =>
    ring && { fromFlat: ring.fromFlat, at: ring.rangAt },
})
