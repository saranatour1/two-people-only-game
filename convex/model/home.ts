import { view as air } from './air'
import { view as anger } from './anger'
import { view as bath } from './bath'
import { view as benefits } from './benefits'
import { view as bowling } from './bowling'
import { view as care } from './care'
import { view as clock } from './clock'
import { view as death } from './death'
import { view as doner } from './doner'
import { view as drinks } from './drinks'
import { view as driving } from './driving'
import { view as family } from './family'
import { view as favourite } from './favourite'
import { view as fishing } from './fishing'
import { view as insurance } from './insurance'
import { view as kitchen } from './kitchen'
import { stickers, view as milestones } from './milestones'
import { view as museum } from './museum'
import { view as obsessions } from './obsessions'
import { view as offices } from './offices'
import { pantry } from './households'
import { view as people } from './people'
import { view as pet } from './pet'
import { view as players } from './players'
import { view as police } from './police'
import { view as racing } from './racing'
import { view as rental } from './rental'
import { view as post } from './post'
import { view as settle } from './settle'
import { view as sleep } from './sleep'
import { view as store } from './store'
import { view as tax } from './tax'
import { view as tiergarten } from './tiergarten'
import { view as trash } from './trash'
import { view as trouble } from './trouble'
import { view as visits } from './visits'
import { view as walkies } from './walkies'

export const HOME = { clock, death, insurance, kitchen, players, sleep, store }
export const PANTRY = { favourite, pantry, trash }
export const PET = { bath, care, pet, walkies }
export const MOODS = { anger, settle }
export const TOWN = {
  air,
  bowling,
  doner,
  drinks,
  driving,
  milestones,
  museum,
  people,
  police,
  post,
  racing,
  rental,
  stickers,
  tiergarten,
  trouble,
  visits,
}
export const HOBBIES = {
  benefits,
  family,
  fishing,
  obsessions,
  offices,
  tax,
}
export const EVERYTHING = {
  ...HOME,
  ...PANTRY,
  ...PET,
  ...MOODS,
  ...TOWN,
  ...HOBBIES,
}
