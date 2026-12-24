import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import type { Id } from './_generated/dataModel'
import { query } from './_generated/server'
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
import { view as milestones } from './milestones'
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
import type { Home } from './lib/homeView'
import { homeOf } from './lib/homeView'

export const viewsValidator = v.object({
  air: v.union(v.null(), air.returns),
  anger: v.union(v.null(), anger.returns),
  bath: v.union(v.null(), bath.returns),
  benefits: v.union(v.null(), benefits.returns),
  care: v.union(v.null(), care.returns),
  death: v.union(v.null(), death.returns),
  doner: v.union(v.null(), doner.returns),
  drinks: v.union(v.null(), drinks.returns),
  driving: v.union(v.null(), driving.returns),
  family: v.union(v.null(), family.returns),
  favourite: v.union(v.null(), favourite.returns),
  fishing: v.union(v.null(), fishing.returns),
  insurance: v.union(v.null(), insurance.returns),
  kitchen: v.union(v.null(), kitchen.returns),
  milestones: v.union(v.null(), milestones.returns),
  museum: v.union(v.null(), museum.returns),
  obsessions: v.union(v.null(), obsessions.returns),
  offices: v.union(v.null(), offices.returns),
  people: v.union(v.null(), people.returns),
  pet: v.union(v.null(), pet.returns),
  players: v.union(v.null(), players.returns),
  police: v.union(v.null(), police.returns),
  rental: v.union(v.null(), rental.returns),
  post: v.union(v.null(), post.returns),
  settle: v.union(v.null(), settle.returns),
  sleep: v.union(v.null(), sleep.returns),
  store: v.union(v.null(), store.returns),
  tax: v.union(v.null(), tax.returns),
  tiergarten: v.union(v.null(), tiergarten.returns),
  trash: v.union(v.null(), trash.returns),
  trouble: v.union(v.null(), trouble.returns),
  visits: v.union(v.null(), visits.returns),
  walkies: v.union(v.null(), walkies.returns),
})

/** What all features show a resident of their flat. */
export const viewsOf = (
  home: Home,
  userId: Id<'users'>,
): Infer<typeof viewsValidator> => ({
  air: air.of(home, userId),
  anger: anger.of(home, userId),
  bath: bath.of(home, userId),
  benefits: benefits.of(home, userId),
  care: care.of(home, userId),
  death: death.of(home, userId),
  doner: doner.of(home, userId),
  drinks: drinks.of(home, userId),
  driving: driving.of(home, userId),
  family: family.of(home, userId),
  favourite: favourite.of(home, userId),
  fishing: fishing.of(home, userId),
  insurance: insurance.of(home, userId),
  kitchen: kitchen.of(home, userId),
  milestones: milestones.of(home, userId),
  museum: museum.of(home, userId),
  obsessions: obsessions.of(home, userId),
  offices: offices.of(home, userId),
  people: people.of(home, userId),
  pet: pet.of(home, userId),
  players: players.of(home, userId),
  police: police.of(home, userId),
  rental: rental.of(home, userId),
  post: post.of(home, userId),
  settle: settle.of(home, userId),
  sleep: sleep.of(home, userId),
  store: store.of(home, userId),
  tax: tax.of(home, userId),
  tiergarten: tiergarten.of(home, userId),
  trash: trash.of(home, userId),
  trouble: trouble.of(home, userId),
  visits: visits.of(home, userId),
  walkies: walkies.of(home, userId),
})

/**
 * What all features show of a flat, in one query and not in one for each: every
 * one of them ran again, for both players, whenever anything in the flat changed.
 * For pages from before `game.current`.
 */
export const current = query({
  args: { householdId: v.id('households') },
  returns: v.union(v.null(), viewsValidator),
  handler: async (
    ctx,
    { householdId },
  ): Promise<Infer<typeof viewsValidator> | null> => {
    const mine = await homeOf(ctx, householdId)
    if (!mine) return null
    const { home, userId } = mine
    return viewsOf(home, userId)
  },
})
