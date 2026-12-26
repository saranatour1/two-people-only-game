import { air } from './air.ts'
import { anger } from './anger.ts'
import { bath } from './bath.ts'
import { care } from './care.ts'
import { death } from './death.ts'
import { doner } from './doner.ts'
import { drinks } from './drinks.ts'
import { driving } from './driving.ts'
import { favourite } from './favourite.ts'
import { heidepark } from './heidepark.ts'
import { insurance } from './insurance.ts'
import { kitchen } from './kitchen.ts'
import { milestones } from './milestones.ts'
import type { Part } from './part.ts'
import { players } from './players.ts'
import { police } from './police.ts'
import { sleep } from './sleep.ts'
import { trash } from './trash.ts'

export const PARTS = {
  air,
  anger,
  bath,
  care,
  death,
  doner,
  drinks,
  driving,
  favourite,
  heidepark,
  insurance,
  kitchen,
  milestones,
  players,
  police,
  sleep,
  trash,
} as const satisfies Record<string, Part>
export type PartName = keyof typeof PARTS
