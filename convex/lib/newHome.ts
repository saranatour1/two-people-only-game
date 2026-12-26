import type { Id } from '../_generated/dataModel'
import type { MutationCtx } from '../_generated/server'
import { STARTING_NEEDS, STARTING_WALLET } from './catalog'
import { logEvent, scheduleNeedAlarm } from './house'
import { getHousehold, patchHousehold } from './household'
import type { Household } from './household'
import type { PetLook } from './petLooks'
import { freshJoinCode } from './residents'
import { rollTastes } from './tastes'

export async function foundHome(
  ctx: MutationCtx,
  petName: string,
  look: PetLook,
): Promise<Household> {
  const now = Date.now()
  const food = { level: STARTING_NEEDS.food, at: now }
  const fun = { level: STARTING_NEEDS.fun, at: now }
  const householdId = await ctx.db.insert('households', {
    ...(await freshJoinCode(ctx)),
    species: look.species,
    look: look.id,
    petName,
    wallet: STARTING_WALLET,
    wasted: 0,
    boxes: 0,
  })
  await ctx.db.insert('rooms', { householdId, lit: false, boxOnMat: false })
  await patchHousehold(
    ctx,
    { _id: householdId },
    { needs: { food, fun }, tastes: rollTastes(Math.random), clock: {} },
  )
  await scheduleNeedAlarm(ctx, householdId, 'food', food)
  await scheduleNeedAlarm(ctx, householdId, 'fun', fun)
  return (await getHousehold(ctx, householdId))!
}

export const logMoveIn = async (
  ctx: MutationCtx,
  { _id, petName }: Pick<Household, '_id' | 'petName'>,
  by: Id<'users'>,
  name: string,
) =>
  await logEvent(
    ctx,
    _id,
    `${name} moved in. ${petName} sniffed their shoes.`,
    { kind: 'home', by },
  )
