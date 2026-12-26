import { validate } from 'convex-helpers/validators'
import type { Doc } from '../_generated/dataModel'
import type { MutationCtx, QueryCtx } from '../_generated/server'
import { blobLook, lookValidator } from './look'
import { outcomeFor } from './oldPlayers'
import { PARTS } from './parts/index'
import type { PartName } from './parts/index'
import { isWhollyMoved } from './parts/store'
import { keptBy, lookOf, storeBackup, storeLook } from './users'

type User = Doc<'users'>
type Home = Doc<'households'>
type Room = Doc<'rooms'>
export type Found = { isOld: boolean; isOnlyThere: boolean }

const OF_USERS = [
  'householdId',
  'shift',
  'spot',
  'seenUntil',
  'look',
  'online',
  'movedInAt',
  'keeps',
] as const satisfies ReadonlyArray<keyof User>
const OF_HOMES: ReadonlyArray<keyof Home> = [
  ...(Object.keys(PARTS) as Array<PartName>),
  'movedParts',
  'residents',
]

const has = <Row extends object>(row: Row, names: ReadonlyArray<keyof Row>) =>
  names.some((name) => row[name] !== undefined)

const without = <Row extends object>(names: ReadonlyArray<keyof Row>) =>
  Object.fromEntries(names.map((name) => [name, undefined])) as Partial<Row>

async function savedFrom(ctx: QueryCtx, user: User) {
  const outcome = await outcomeFor(ctx, user)
  const isResident = outcome === 'linked' || outcome === 'livesElsewhere'
  const isHomeless = ['homeless', 'homeIsGone', 'homeIsFull'].includes(outcome)
  const look = blobLook(user.look)
  const isWorn = look && validate(lookValidator, look)
  return {
    isClear: isResident || isHomeless,
    look: isWorn && !(await lookOf(ctx, user._id)) ? look : undefined,
    keeps:
      isHomeless && !(await keptBy(ctx, user._id)) ? user.keeps : undefined,
  }
}

export async function oldInUser(ctx: QueryCtx, user: User): Promise<Found> {
  const isOld = has(user, OF_USERS)
  if (!isOld) return { isOld, isOnlyThere: false }
  const { isClear, look, keeps } = await savedFrom(ctx, user)
  return { isOld, isOnlyThere: !isClear || Boolean(look ?? keeps) }
}

export const oldInHome = (home: Home): Found => ({
  isOld: has(home, OF_HOMES),
  isOnlyThere: !isWhollyMoved(home),
})

export async function saveUser(ctx: MutationCtx, user: User): Promise<void> {
  const { look, keeps } = await savedFrom(ctx, user)
  if (look) await storeLook(ctx, user._id, look)
  if (keeps) await storeBackup(ctx, user._id, keeps)
}

export async function clearUser(ctx: MutationCtx, user: User): Promise<void> {
  const { isOld, isOnlyThere } = await oldInUser(ctx, user)
  if (isOld && !isOnlyThere)
    await ctx.db.patch('users', user._id, without<User>(OF_USERS))
}

export async function clearHome(ctx: MutationCtx, home: Home): Promise<void> {
  if (has(home, OF_HOMES) && isWhollyMoved(home))
    await ctx.db.patch('households', home._id, without<Home>(OF_HOMES))
}

export async function clearRoom(ctx: MutationCtx, room: Room): Promise<void> {
  if (room.players)
    await ctx.db.patch('rooms', room._id, { players: undefined })
}
