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
import { forum } from './forum.ts'
import { heidepark } from './heidepark.ts'
import { insurance } from './insurance.ts'
import { kitchen } from './kitchen.ts'
import { milestones } from './milestones.ts'
import { museum } from './museum.ts'
import { obsessions } from './obsessions.ts'
import { offices } from './offices.ts'
import type { Part } from './part.ts'
import { people } from './people.ts'
import { players } from './players.ts'
import { police } from './police.ts'
import { post } from './post.ts'
import { rental } from './rental.ts'
import { settle } from './settle.ts'
import { sleep } from './sleep.ts'
import { supermarket } from './supermarket.ts'
import { tax } from './tax.ts'
import { tiergarten } from './tiergarten.ts'
import { trash } from './trash.ts'
import { trouble } from './trouble.ts'
import { visits } from './visits.ts'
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
  forum,
  heidepark,
  insurance,
  kitchen,
  milestones,
  museum,
  obsessions,
  offices,
  people,
  players,
  police,
  post,
  rental,
  settle,
  sleep,
  store: supermarket,
  tax,
  tiergarten,
  trash,
  trouble,
  visits,
  walkies,
} as const satisfies Record<string, Part>
export type PartName = keyof typeof PARTS
