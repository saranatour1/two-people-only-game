import type { Doc, Id } from '../_generated/dataModel'
import type { MutationCtx, QueryCtx } from '../_generated/server'
import { FLATS_PER_BUILDING, MAX_PLAYERS } from './catalog.ts'
import { isNotingChanges, noteChange } from './changes.ts'
import { isWatched } from './milestones.ts'
import { PARTS } from './parts/index.ts'
import type { PartName } from './parts/index.ts'
import { keyOfPart } from './parts/store.ts'

type Fields = Omit<Doc<'households'>, 'movedParts'>
type Stored = { [Name in keyof Required<Fields>]: Fields[Name] }
type HouseholdId = Id<'households'>
export type HomePart = PartName | 'residents'
type AlwaysThere = 'deliveries' | 'inventory' | 'learned' | 'needs' | 'tastes'
type PartOf<Name extends HomePart> = Name extends 'residents'
  ? Array<Id<'users'>>
  : Name extends AlwaysThere
    ? NonNullable<Stored[Name]>
    : Stored[Name] | undefined
export type Household<Read extends HomePart = never> = Omit<
  Stored,
  HomePart
> & { [Name in Read]: PartOf<Name> }
export type WholeHousehold = Household<HomePart>
type HouseholdPatch = Partial<
  Omit<Fields, '_id' | '_creationTime' | 'residents'>
>

const PART_NAMES = Object.keys(PARTS) as Array<PartName>
const HOME_PARTS: ReadonlyArray<HomePart> = [...PART_NAMES, 'residents']
const isPart = (name: string): name is HomePart =>
  HOME_PARTS.some((part) => part === name)

const UNREAD = Object.create(
  Object.prototype,
  Object.fromEntries(
    HOME_PARTS.map((name) => [
      name,
      {
        get() {
          throw new Error(`Nobody has read ${name} of this home.`)
        },
      },
    ]),
  ),
)

export const residentsIn = async (ctx: QueryCtx, householdId: HouseholdId) =>
  await ctx.db
    .query('residents')
    .withIndex('by_householdId', (q) => q.eq('householdId', householdId))
    .take(MAX_PLAYERS)

export async function usersLivingIn(
  ctx: QueryCtx,
  householdId: HouseholdId,
): Promise<Array<Doc<'users'>>> {
  const residents = await residentsIn(ctx, householdId)
  const users = await Promise.all(
    residents.map(({ userId }) => ctx.db.get('users', userId)),
  )
  return users
    .filter((user) => user !== null)
    .sort((one, other) => one._creationTime - other._creationTime)
}

const residentIdsIn = async (ctx: QueryCtx, householdId: HouseholdId) =>
  (await usersLivingIn(ctx, householdId)).map(({ _id }) => _id)

export async function fillOldResidents(
  ctx: MutationCtx,
  householdId: HouseholdId,
): Promise<void> {
  const residents = await residentIdsIn(ctx, householdId)
  await ctx.db.patch('households', householdId, { residents })
  const room = await ctx.db
    .query('rooms')
    .withIndex('by_householdId', (q) => q.eq('householdId', householdId))
    .unique()
  if (room) await ctx.db.patch('rooms', room._id, { players: residents })
}

async function partOf(
  ctx: QueryCtx,
  householdId: HouseholdId,
  name: HomePart,
): Promise<unknown> {
  if (name === 'residents') return await residentIdsIn(ctx, householdId)
  const part = (await ctx.db.get(
    'parts' as never,
    keyOfPart(householdId, name) as never,
  )) as { value?: unknown } | null
  return part?.value
}

export async function getHousehold<Read extends HomePart = never>(
  ctx: QueryCtx,
  householdId: HouseholdId,
  ...parts: Array<Read>
): Promise<Household<Read> | null> {
  const [household, ...read] = await Promise.all([
    ctx.db.get('households', householdId),
    ...parts.map((name) => partOf(ctx, householdId, name)),
  ])
  return (
    household &&
    ({
      __proto__: UNREAD,
      ...household,
      ...Object.fromEntries(parts.map((name, at) => [name, read[at]])),
    } as unknown as Household<Read>)
  )
}

export async function getWholeHousehold(
  ctx: QueryCtx,
  householdId: HouseholdId,
): Promise<WholeHousehold | null> {
  await ctx.db.get('wholeHomes' as never, `${householdId}/` as never)
  return await getHousehold(ctx, householdId, ...HOME_PARTS)
}

export async function readAlso<Read extends HomePart>(
  ctx: QueryCtx,
  { _id }: Pick<Household, '_id'>,
  ...parts: Array<Read>
): Promise<Household<Read>> {
  const household = await getHousehold(ctx, _id, ...parts)
  if (!household) throw new Error('This home is gone.')
  return household
}

export const readNamed = async (
  ctx: QueryCtx,
  householdId: HouseholdId,
  names: ReadonlyArray<string>,
): Promise<(Household & Partial<WholeHousehold>) | null> =>
  await getHousehold(ctx, householdId, ...names.filter(isPart))

export async function householdsIn<Read extends HomePart = never>(
  ctx: QueryCtx,
  building: number,
  ...parts: Array<Read>
): Promise<Array<Household<Read>>> {
  const flats = await ctx.db
    .query('households')
    .withIndex('by_building_and_flat', (q) => q.eq('building', building))
    .take(FLATS_PER_BUILDING)
  const households = await Promise.all(
    flats.map(({ _id }) => getHousehold(ctx, _id, ...parts)),
  )
  return households.filter((household) => household !== null)
}

export async function neighbourAt<Read extends HomePart = never>(
  ctx: QueryCtx,
  { building, flat: own }: Pick<Household, 'building' | 'flat'>,
  flat: number,
  ...parts: Array<Read>
): Promise<Household<Read> | null> {
  if (building === undefined || flat === own) return null
  const found = await ctx.db
    .query('households')
    .withIndex('by_building_and_flat', (q) =>
      q.eq('building', building).eq('flat', flat),
    )
    .first()
  return found && (await getHousehold(ctx, found._id, ...parts))
}

const valuesOf = (home: Record<string, unknown>, names: Array<string>) =>
  Object.fromEntries(names.map((name) => [name, home[name]]))

type Change<Read extends HomePart> =
  HouseholdPatch | ((household: Household<Read>) => HouseholdPatch)

export async function patchHousehold<Read extends HomePart = never>(
  ctx: MutationCtx,
  { _id }: Pick<Household, '_id'>,
  ...rest: [...parts: Array<Read>, change: Change<Read>]
): Promise<void> {
  const change = rest.at(-1) as Change<Read>
  const parts = rest.slice(0, -1) as Array<Read>
  const patch: Record<string, unknown> =
    typeof change === 'function'
      ? change((await getHousehold(ctx, _id, ...parts))!)
      : { ...change }
  const watched = Object.keys(patch).filter(isWatched)
  if (watched.length > 0 && isNotingChanges(ctx)) {
    const before = await readNamed(ctx, _id, watched)
    if (before) noteChange(ctx, _id, valuesOf(before, watched))
  }
  for (const name of PART_NAMES)
    if (Object.hasOwn(patch, name)) {
      const { [name]: value } = patch
      delete patch[name]
      await ctx.db.patch(
        'parts' as never,
        keyOfPart(_id, name) as never,
        { value } as never,
      )
    }
  if (Object.keys(patch).length > 0)
    await ctx.db.patch('households', _id, patch)
}

type Part<Name extends PartName> = NonNullable<Stored[Name]>
type HomeOrId = HouseholdId | Pick<Household, '_id'>

export const partPatcher =
  <Name extends PartName>(name: Name) =>
  (
    ctx: MutationCtx,
    home: HomeOrId,
    change: (part: Part<Name>) => Partial<Part<Name>>,
  ): Promise<void> =>
    patchHousehold(
      ctx,
      typeof home === 'string' ? { _id: home } : home,
      name,
      (household) => {
        const part = (household[name] ?? {}) as Part<Name>
        return { [name]: { ...part, ...change(part) } }
      },
    )

type Players<Player> = { players?: Record<Id<'users'>, Player> }
type WithPlayers = {
  [Name in PartName]: Part<Name> extends Players<object> ? Name : never
}[PartName]
type PlayerIn<Name extends WithPlayers> =
  Part<Name> extends Players<infer Player extends object> ? Player : never

export const playerPatcher =
  <Name extends WithPlayers>(name: Name) =>
  (
    ctx: MutationCtx,
    home: HomeOrId,
    userId: Id<'users'>,
    change: (player: PlayerIn<Name>) => Partial<PlayerIn<Name>>,
  ): Promise<void> =>
    partPatcher(name)(ctx, home, (part) => {
      const { players } = part as Players<PlayerIn<Name>>
      const player = (players?.[userId] ?? {}) as PlayerIn<Name>
      return {
        players: { ...players, [userId]: { ...player, ...change(player) } },
      } as unknown as Partial<Part<Name>>
    })
