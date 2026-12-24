import { SHIFTS } from './catalog.ts'
import type { ShiftId } from './catalog.ts'
import type { home as insurance } from './insurance.ts'
import type { Infer } from 'convex/values'

const PARKED = ['air', 'forum', 'insurance', 'museum'] as const
export type Parked = (typeof PARKED)[number]

export const isParked = (feature: string): feature is Parked =>
  PARKED.some((name) => name === feature)

const PARKED_SHIFTS: ReadonlyArray<ShiftId> = [
  'spit',
  'shelves',
  'guard',
  'night',
]

export const OPEN_SHIFTS = SHIFTS.filter(
  ({ id }) => !PARKED_SHIFTS.includes(id),
)

type Begun = {
  insurance?: Infer<typeof insurance>
}

export function begunIn({ insurance }: Begun): Array<Parked> {
  const begun: Partial<Record<Parked, boolean>> = {
    insurance: Object.values(insurance?.players ?? {}).some(({ bill }) => bill),
  }
  return PARKED.filter((name) => isParked(name) && begun[name])
}
