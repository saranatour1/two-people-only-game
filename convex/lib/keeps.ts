import type { Infer } from 'convex/values'
import type { keeps as air } from './air'
import type { keeps as anger } from './anger'
import type { keeps as benefits } from './benefits'
import type { keeps as bowling } from './bowling'
import type { keeps as care } from './care'
import type { keeps as death } from './death'
import type { keeps as doner } from './doner'
import type { keeps as drinks } from './drinks'
import type { keeps as family } from './family'
import type { keeps as favourite } from './favourite'
import type { keeps as fishing } from './fishing'
import type { keeps as forum } from './forum'
import type { keeps as insurance } from './insurance'
import type { keeps as milestones } from './milestones'
import type { keeps as museum } from './museum'
import type { keeps as obsessions } from './obsessions'
import type { keeps as offices } from './offices'
import type { keeps as people } from './people'
import type { keeps as police } from './police'
import type { keeps as racing } from './racing'
import type { keeps as rental } from './rental'
import type { keeps as sleep } from './sleep'
import type { keeps as tax } from './tax'
import type { keeps as tiergarten } from './tiergarten'
import type { keeps as trash } from './trash'
import type { keeps as trouble } from './trouble'
import type { keeps as walkies } from './walkies'
import type { Offence } from './condition'

export type Keeps = {
  deadUntil?: number
  jailUntil?: number
  offences?: Array<Offence>
  air?: Infer<typeof air>
  anger?: Infer<typeof anger>
  benefits?: Infer<typeof benefits>
  bowling?: Infer<typeof bowling>
  care?: Infer<typeof care>
  death?: Infer<typeof death>
  doner?: Infer<typeof doner>
  drinks?: Infer<typeof drinks>
  family?: Infer<typeof family>
  favourite?: Infer<typeof favourite>
  fishing?: Infer<typeof fishing>
  forum?: Infer<typeof forum>
  insurance?: Infer<typeof insurance>
  milestones?: Infer<typeof milestones>
  museum?: Infer<typeof museum>
  obsessions?: Infer<typeof obsessions>
  offices?: Infer<typeof offices>
  people?: Infer<typeof people>
  police?: Infer<typeof police>
  racing?: Infer<typeof racing>
  rental?: Infer<typeof rental>
  sleep?: Infer<typeof sleep>
  tax?: Infer<typeof tax>
  tiergarten?: Infer<typeof tiergarten>
  trash?: Infer<typeof trash>
  trouble?: Infer<typeof trouble>
  walkies?: Infer<typeof walkies>
}
