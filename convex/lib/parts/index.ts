import { bath } from './bath.ts'
import { death } from './death.ts'
import { doner } from './doner.ts'
import { drinks } from './drinks.ts'
import { insurance } from './insurance.ts'
import { milestones } from './milestones.ts'
import type { Part } from './part.ts'
import { players } from './players.ts'
import { police } from './police.ts'
import { sleep } from './sleep.ts'

export const PARTS = {
  bath,
  death,
  doner,
  drinks,
  insurance,
  milestones,
  players,
  police,
  sleep,
} as const satisfies Record<string, Part>
export type PartName = keyof typeof PARTS
