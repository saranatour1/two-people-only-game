import type { Doc, Id } from '../_generated/dataModel'
import type { MutationCtx } from '../_generated/server'
import * as air from '../air'
import * as anger from '../anger'
import * as care from '../care'
import * as death from '../death'
import * as doner from '../doner'
import * as drinks from '../drinks'
import * as family from '../family'
import * as favourite from '../favourite'
import * as fishing from '../fishing'
import * as forum from '../forum'
import * as museum from '../museum'
import * as insurance from '../insurance'
import * as milestones from '../milestones'
import * as obsessions from '../obsessions'
import * as benefits from '../benefits'
import * as offices from '../offices'
import * as people from '../people'
import * as police from '../police'
import * as sleep from '../sleep'
import * as tax from '../tax'
import * as tiergarten from '../tiergarten'
import * as trash from '../trash'
import * as trouble from '../trouble'
import * as walkies from '../walkies'
import { arrivedIn, isHere } from './arrivals'
import { isParked } from './parked'

export type Keeps = NonNullable<Doc<'users'>['keeps']>
/** Hooks get ids, not documents, so nobody works with an old copy of a flat. */
export type Resident = { userId: Id<'users'>; householdId: Id<'households'> }

export type FeatureName =
  | 'air'
  | 'anger'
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
  | 'sleep'
  | 'tax'
  | 'tiergarten'
  | 'trash'
  | 'trouble'
  | 'walkies'

/** What a feature can do when something happens elsewhere. All of it is optional. */
export type Hooks<Name extends FeatureName> = {
  /**
   * Lets something happen to a player who is home and free. Returns false, and
   * changes nothing, when it has nothing for them right now.
   */
  event?: (ctx: MutationCtx, who: Resident) => Promise<boolean>
  /** A player has no health left. */
  healthGone?: (ctx: MutationCtx, who: Resident) => Promise<void>
  /**
   * Cleans up while the player still lives there. What it returns goes with them
   * and is given to `movedIn` at their next flat.
   */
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

/**
 * A function and not a constant: the features import helpers that import this
 * file, so while it loads, some of them do not exist yet.
 */
function features(): { [Name in FeatureName]: Hooks<Name> } {
  return {
    air: air.hooks,
    anger: anger.hooks,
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
    sleep: sleep.hooks,
    tax: tax.hooks,
    tiergarten: tiergarten.hooks,
    trash: trash.hooks,
    trouble: trouble.hooks,
    walkies: walkies.hooks,
  }
}

/** Asks the features in random order until one has something to happen. */
export async function oneEvent(ctx: MutationCtx, who: Resident): Promise<void> {
  const household = await ctx.db.get('households', who.householdId)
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

/** Lets every feature clean up, and collects what the leaver takes along. */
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
