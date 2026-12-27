import { air } from './air.ts'
import { anger } from './anger.ts'
import { bath } from './bath.ts'
import { bell } from './bell.ts'
import { benefits } from './benefits.ts'
import { bowling } from './bowling.ts'
import { care } from './care.ts'
import { clock } from './clock.ts'
import { death } from './death.ts'
import { deliveries } from './deliveries.ts'
import { doner } from './doner.ts'
import { drinks } from './drinks.ts'
import { driving } from './driving.ts'
import { family } from './family.ts'
import { favourite } from './favourite.ts'
import { fishing } from './fishing.ts'
import { floorBox } from './floorBox.ts'
import { forum } from './forum.ts'
import { heidepark } from './heidepark.ts'
import { insurance } from './insurance.ts'
import { inventory } from './inventory.ts'
import { kitchen } from './kitchen.ts'
import { lastReaction } from './lastReaction.ts'
import { learned } from './learned.ts'
import { milestones } from './milestones.ts'
import { museum } from './museum.ts'
import { needs } from './needs.ts'
import { obsessions } from './obsessions.ts'
import { offices } from './offices.ts'
import type { Part } from './part.ts'
import { people } from './people.ts'
import { petAt } from './petAt.ts'
import { players } from './players.ts'
import { police } from './police.ts'
import { post } from './post.ts'
import { racing } from './racing.ts'
import { rental } from './rental.ts'
import { settle } from './settle.ts'
import { sleep } from './sleep.ts'
import { supermarket } from './supermarket.ts'
import { tastes } from './tastes.ts'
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
  bell,
  benefits,
  bowling,
  care,
  clock,
  death,
  deliveries,
  doner,
  drinks,
  driving,
  family,
  favourite,
  fishing,
  floorBox,
  forum,
  heidepark,
  insurance,
  inventory,
  kitchen,
  lastReaction,
  learned,
  milestones,
  museum,
  needs,
  obsessions,
  offices,
  people,
  petAt,
  players,
  police,
  post,
  racing,
  rental,
  settle,
  sleep,
  store: supermarket,
  tastes,
  tax,
  tiergarten,
  trash,
  trouble,
  visits,
  walkies,
} as const satisfies Record<string, Part>
export type PartName = keyof typeof PARTS
