import { air } from './air.ts'
import { anger } from './anger.ts'
import { bath } from './bath.ts'
import { benefits } from './benefits.ts'
import { care } from './care.ts'
import { death } from './death.ts'
import { doner } from './doner.ts'
import { drinks } from './drinks.ts'
import { driving } from './driving.ts'
import { family } from './family.ts'
import { favourite } from './favourite.ts'
import { fishing } from './fishing.ts'
import { heidepark } from './heidepark.ts'
import { insurance } from './insurance.ts'
import { kitchen } from './kitchen.ts'
import { milestones } from './milestones.ts'
import { offices } from './offices.ts'
import type { Part } from './part.ts'
import { players } from './players.ts'
import { police } from './police.ts'
import { settle } from './settle.ts'
import { sleep } from './sleep.ts'
import { tax } from './tax.ts'
import { tiergarten } from './tiergarten.ts'
import { trash } from './trash.ts'
import { walkies } from './walkies.ts'

export const PARTS = {
  air,
  anger,
  bath,
  benefits,
  care,
  death,
  doner,
  drinks,
  driving,
  family,
  favourite,
  fishing,
  heidepark,
  insurance,
  kitchen,
  milestones,
  offices,
  players,
  police,
  settle,
  sleep,
  tax,
  tiergarten,
  trash,
  walkies,
} as const satisfies Record<string, Part>
export type PartName = keyof typeof PARTS
