import type { Id } from '../_generated/dataModel'
import type { MutationCtx } from '../_generated/server'
import * as air from '../model/air'
import * as anger from '../model/anger'
import * as bowling from '../model/bowling'
import * as care from '../model/care'
import * as death from '../model/death'
import * as doner from '../model/doner'
import * as drinks from '../model/drinks'
import * as family from '../model/family'
import * as favourite from '../model/favourite'
import * as fishing from '../model/fishing'
import * as forum from '../model/forum'
import * as museum from '../model/museum'
import * as insurance from '../model/insurance'
import * as milestones from '../model/milestones'
import * as obsessions from '../model/obsessions'
import * as benefits from '../model/benefits'
import * as offices from '../model/offices'
import * as people from '../model/people'
import * as police from '../model/police'
import * as racing from '../model/racing'
import * as rental from '../model/rental'
import * as sleep from '../model/sleep'
import * as tax from '../model/tax'
import * as tiergarten from '../model/tiergarten'
import * as trash from '../model/trash'
import * as trouble from '../model/trouble'
import * as walkies from '../model/walkies'
import { arrivedIn, isHere } from './arrivals'
import { isParked } from './parked'
import type { Keeps } from './keeps'
import { getWholeHousehold } from './household'

export type Resident = { userId: Id<'users'>; householdId: Id<'households'> }

export type FeatureName =
  | 'air'
  | 'anger'
  | 'bowling'
  | 'care'
  | 'death'
  | 'doner'
  | 'drinks'
  | 'family'
  | 'favourite'
  | 'fishing'
  | 'forum'
  | 'museum'
  | 'insurance'
  | 'milestones'
  | 'obsessions'
  | 'benefits'
  | 'offices'
  | 'people'
  | 'police'
  | 'racing'
  | 'rental'
  | 'sleep'
  | 'tax'
  | 'tiergarten'
  | 'trash'
  | 'trouble'
  | 'walkies'

export type Hooks<Name extends FeatureName> = {
  event?: (ctx: MutationCtx, who: Resident) => Promise<boolean>
  healthGone?: (ctx: MutationCtx, who: Resident) => Promise<void>
  movingOut?: (
    ctx: MutationCtx,
    who: Resident,
  ) => Promise<Keeps[Name] | undefined>
  movedIn?: (
    ctx: MutationCtx,
    who: Resident,
    kept: Keeps[Name] | undefined,
  ) => Promise<void>
}

function features(): { [Name in FeatureName]: Hooks<Name> } {
  return {
    air: air.hooks,
    anger: anger.hooks,
    bowling: bowling.hooks,
    care: care.hooks,
    death: death.hooks,
    doner: doner.hooks,
    drinks: drinks.hooks,
    family: family.hooks,
    favourite: favourite.hooks,
    fishing: fishing.hooks,
    forum: forum.hooks,
    museum: museum.hooks,
    insurance: insurance.hooks,
    milestones: milestones.hooks,
    obsessions: obsessions.hooks,
    benefits: benefits.hooks,
    offices: offices.hooks,
    people: people.hooks,
    police: police.hooks,
    racing: racing.hooks,
    rental: rental.hooks,
    sleep: sleep.hooks,
    tax: tax.hooks,
    tiergarten: tiergarten.hooks,
    trash: trash.hooks,
    trouble: trouble.hooks,
    walkies: walkies.hooks,
  }
}

export async function oneEvent(ctx: MutationCtx, who: Resident): Promise<void> {
  const household = await getWholeHousehold(ctx, who.householdId)
  if (!household) return
  const arrived = arrivedIn(household)
  const events = Object.entries(features()).flatMap(([name, { event }]) =>
    event && !isParked(name) && isHere(arrived, name) ? event : [],
  )
  while (events.length > 0) {
    const [event] = events.splice(Math.floor(Math.random() * events.length), 1)
    if (await event(ctx, who)) return
  }
}

export async function healthGone(
  ctx: MutationCtx,
  who: Resident,
): Promise<void> {
  for (const hooks of Object.values(features()))
    await hooks.healthGone?.(ctx, who)
}

export async function movingOut(
  ctx: MutationCtx,
  who: Resident,
): Promise<Pick<Keeps, FeatureName>> {
  const kept: Record<string, unknown> = {}
  for (const [name, hooks] of Object.entries(features()))
    kept[name] = await hooks.movingOut?.(ctx, who)
  return kept
}

export async function movedIn(
  ctx: MutationCtx,
  who: Resident,
  kept: Keeps | undefined,
): Promise<void> {
  const all = features()
  const tell = async <Name extends FeatureName>(name: Name) =>
    await all[name].movedIn?.(ctx, who, kept?.[name])
  for (const name of Object.keys(all) as Array<FeatureName>) await tell(name)
}
