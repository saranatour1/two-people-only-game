import type { floorBox as rows } from '../rows/floorBox.ts'
import { definePart } from './part.ts'

export const floorBox = definePart<{ since: number } | undefined, typeof rows>({
  toRows: (box) => ({ open: box && { openedAt: box.since } }),
  fromRows: ({ open: [open] }) => open && { since: open.openedAt },
})
