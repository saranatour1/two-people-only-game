import { v } from 'convex/values'
import type { Id } from '../_generated/dataModel'
import { view as air } from './air'
import { view as anger } from './anger'
import { view as bath } from './bath'
import { view as benefits } from './benefits'
import { view as care } from './care'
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
import { view as people } from './people'
import { view as pet } from './pet'
import { view as players } from './players'
import { view as police } from './police'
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
import type { Home } from '../lib/homeView'
import { homeOf } from '../lib/homeView'
import { query } from '../lib/functions'

export const viewsOf = (home: Home, userId: Id<'users'>) => ({
  air: air(home, userId),
  anger: anger(home, userId),
  bath: bath(home, userId),
  benefits: benefits(home, userId),
  care: care(home, userId),
  death: death(home, userId),
  doner: doner(home, userId),
  drinks: drinks(home, userId),
  driving: driving(home, userId),
  family: family(home, userId),
  favourite: favourite(home, userId),
  fishing: fishing(home, userId),
  insurance: insurance(home, userId),
  kitchen: kitchen(home, userId),
  milestones: milestones(home, userId),
  museum: museum(home, userId),
  obsessions: obsessions(home, userId),
  offices: offices(home, userId),
  people: people(home, userId),
  pet: pet(home, userId),
  players: players(home, userId),
  police: police(home, userId),
  rental: rental(home, userId),
  post: post(home, userId),
  settle: settle(home, userId),
  sleep: sleep(home, userId),
  stickers: stickers(home, userId),
  store: store(home, userId),
  tax: tax(home, userId),
  tiergarten: tiergarten(home, userId),
  trash: trash(home, userId),
  trouble: trouble(home, userId),
  visits: visits(home, userId),
  walkies: walkies(home, userId),
})

const current = query({
  args: { householdId: v.id('households') },
  handler: async (ctx, { householdId }) => {
    const mine = await homeOf(ctx, householdId)
    if (!mine) return null
    const { home, userId } = mine
    return viewsOf(home, userId)
  },
})

export const homeApi = { current }
