import { v } from 'convex/values'
import { bath } from './bath.ts'

const { wash, panic, hand, bump, scratch, coat } = bath.kinds
const householdId = v.id('households')

export const NEW_NAMES: Record<string, string> = {
  bath: 'bath.wash',
  bathPanic: 'bath.panic',
  bathHand: 'bath.hand',
  bathBump: 'bath.bump',
  scratch: 'bath.scratch',
  petCoat: 'bath.coat',
}

export const oldBathRows = [
  v.object({ householdId, kind: v.literal('bath'), ...wash }),
  v.object({ householdId, kind: v.literal('bathPanic'), ...panic }),
  v.object({ householdId, kind: v.literal('bathHand'), ...hand }),
  v.object({ householdId, kind: v.literal('bathBump'), ...bump }),
  v.object({ householdId, kind: v.literal('scratch'), ...scratch }),
  v.object({ householdId, kind: v.literal('petCoat'), ...coat }),
]
