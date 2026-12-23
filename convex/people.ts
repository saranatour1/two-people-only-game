import { getAuthUserId } from '@convex-dev/auth/server'
import { ConvexError, v } from 'convex/values'
import type { Infer } from 'convex/values'
import type { Doc, Id } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import { mutation, query } from './_generated/server'
import { requireHome } from './lib/access'
import { MAX_BOXES, needLevel } from './lib/catalog'
import type { Hooks } from './lib/features'
import { logEvent, patchHousehold, scheduleNeedAlarm } from './lib/house'
import { isWearable, lookValidator } from './lib/look'
import {
  EGG_MONEY,
  FOLK,
  MAX_NAME,
  SPOILED_LEVEL,
  STRANGER,
  TIP,
  cleanName,
  findEgg,
  forSpecies,
  greeted,
  helped,
  isSpoiled,
  knownValidator,
  moodOf,
  sawLine,
  teased,
  wantsHelp,
} from './lib/people'
import type { Known } from './lib/people'
import { petPlace, setPetPlace } from './lib/pet'
import { heal, offend } from './lib/players'
import { TOWNSPEOPLE, findTownsperson } from './lib/townspeople'
import type * as people from './lib/people'

type Home = Doc<'households'>
type Town = Infer<typeof people.home>

const townOf = (household: Home): Town => household.people ?? {}
const knownTo = (
  household: Home,
  userId: Id<'users'>,
  personId: string,
): Known => townOf(household).known?.[userId]?.[personId] ?? STRANGER

/** Works from what is stored now, so two changes in one mutation both count. */
const patchTown = (
  ctx: MutationCtx,
  household: Pick<Home, '_id'>,
  change: (town: Town) => Partial<Town>,
) =>
  patchHousehold(ctx, household, (now) => {
    const town = townOf(now)
    return { people: { ...town, ...change(town) } }
  })

const remember = (
  ctx: MutationCtx,
  household: Home,
  userId: Id<'users'>,
  personId: string,
  known: Known,
) =>
  patchTown(ctx, household, (town) => ({
    known: {
      ...town.known,
      [userId]: { ...town.known?.[userId], [personId]: known },
    },
  }))

const withoutFavour = (town: Town, userId: Id<'users'>) => {
  const { [userId]: _done, ...favours } = town.favours ?? {}
  return favours
}

function requirePerson(personId: string) {
  const person = findTownsperson(personId)
  if (!person || !Object.hasOwn(FOLK, personId))
    throw new ConvexError('Nobody here knows who that is.')
  return { ...person, ...FOLK[personId] }
}

/** The name this flat gave them. */
const nameOf = (household: Home, personId: string) =>
  townOf(household).changed?.[personId]?.name ??
  findTownsperson(personId)?.name ??
  'Someone'

/** A new friend leaves something on the doormat, once for every player. */
async function befriend(
  ctx: MutationCtx,
  household: Home,
  userId: Id<'users'>,
  personId: string,
): Promise<void> {
  const now = (await ctx.db.get('households', household._id))!
  const known = knownTo(now, userId, personId)
  if (known.gifted || moodOf(known) !== 'friend') return
  const { text, money = 0, heal: health = 0, box } = FOLK[personId].gift
  await remember(ctx, now, userId, personId, { ...known, gifted: true })
  await patchTown(ctx, now, () => ({ news: { text, at: Date.now() } }))
  if (money || box)
    await patchHousehold(ctx, now, ({ wallet, boxes }) => ({
      wallet: wallet + money,
      boxes: box ? Math.min(MAX_BOXES, boxes + 1) : boxes,
    }))
  if (health) await heal(ctx, userId, health)
  await logEvent(ctx, now._id, text, {
    kind: 'gift',
    by: userId,
    ...(money ? { money } : {}),
  })
}

/**
 * Who thinks what of you, and how your flat changed the townspeople. The caller
 * passes their own flat, so this never reads `users`, like players.current.
 */
export const town = query({
  args: { householdId: v.id('households') },
  returns: v.union(
    v.null(),
    v.object({
      known: v.record(v.string(), knownValidator),
      changed: v.record(
        v.string(),
        v.object({ name: v.string(), look: v.optional(lookValidator) }),
      ),
      eggs: v.array(v.string()),
      /** Whose favour you are doing. */
      favour: v.union(v.null(), v.string()),
      news: v.union(v.null(), v.object({ text: v.string(), at: v.number() })),
    }),
  ),
  handler: async (ctx, { householdId }) => {
    const userId = await getAuthUserId(ctx)
    const household = await ctx.db.get('households', householdId)
    if (!userId || !household?.residents?.includes(userId)) return null
    const { known, changed, eggs, favours, news } = townOf(household)
    return {
      known: known?.[userId] ?? {},
      changed: changed ?? {},
      eggs: eggs ?? [],
      favour: favours?.[userId] ?? null,
      news: news ?? null,
    }
  },
})

const reply = v.object({
  says: v.string(),
  /** Whether they like you more or less than before. */
  change: v.number(),
})

const pick = <T>(list: ReadonlyArray<T>) =>
  list[Math.floor(Math.random() * list.length)]

/** What grandma noticed about a player, or null when she missed it. */
async function gossip(
  ctx: MutationCtx,
  household: Home,
  userId: Id<'users'>,
): Promise<string | null> {
  const latest = await ctx.db
    .query('events')
    .withIndex('by_householdId', (q) => q.eq('householdId', household._id))
    .order('desc')
    .take(12)
  return sawLine(
    latest.filter(({ by }) => by === userId).map(({ kind }) => kind),
    Boolean(household.players?.[userId]?.offences?.length),
    Math.random(),
  )
}

/** Says hello, listens to an opinion, or makes fun of somebody. */
export const talk = mutation({
  args: {
    personId: v.string(),
    how: v.union(v.literal('greet'), v.literal('chat'), v.literal('tease')),
  },
  returns: reply,
  handler: async (ctx, { personId, how }) => {
    const { user, household } = await requireHome(ctx)
    const person = requirePerson(personId)
    const before = knownTo(household, user._id, personId)
    const mood = moodOf(before)
    const say = (line: string, change = 0) => ({
      says: forSpecies(line, household.species),
      change,
    })

    if (how === 'tease') {
      const after = teased(before)
      if (after.likes !== before.likes)
        await remember(ctx, household, user._id, personId, after)
      // In Germany this is an actual crime.
      if (mood === 'fedUp') await offend(ctx, user._id, 'insult')
      return say(mood === 'fedUp' ? person.cold : person.hurt, -1)
    }
    if (how === 'greet') {
      const after = greeted(before, Date.now())
      if (after !== before)
        await remember(ctx, household, user._id, personId, after)
      const change = after.likes - before.likes
      return say(
        mood === 'friend'
          ? person.warm
          : mood === 'fedUp'
            ? person.cold
            : pick(HELLOS),
        change,
      )
    }
    if (mood === 'fedUp') return say(person.cold)
    // Grandma would rather talk about you.
    const seen =
      personId === 'grandma' && Math.random() < 0.6
        ? await gossip(ctx, household, user._id)
        : null
    return say(seen ?? pick(person.opinions))
  },
})

const HELLOS = ['Moin.', 'Moin moin.', 'Na?', 'Tach.', 'Moin. Cold today.']

/** Takes something along for somebody. A new favour replaces the last one. */
export const takeFavour = mutation({
  args: { personId: v.string() },
  returns: reply,
  handler: async (ctx, { personId }) => {
    const { user, household } = await requireHome(ctx)
    const { favour, cold } = requirePerson(personId)
    const known = knownTo(household, user._id, personId)
    if (moodOf(known) === 'fedUp') throw new ConvexError(cold)
    if (!wantsHelp(known, Date.now()))
      throw new ConvexError('Nothing to do right now. Come back later.')
    await patchTown(ctx, household, (town) => ({
      favours: { ...town.favours, [user._id]: personId },
    }))
    return { says: forSpecies(favour.ask, household.species), change: 0 }
  },
})

/** Brings it to the right person. Both of them like you for it. */
export const handOver = mutation({
  args: { personId: v.string() },
  returns: reply,
  handler: async (ctx, { personId }) => {
    const { user, household, name } = await requireHome(ctx)
    const from = townOf(household).favours?.[user._id]
    if (!from || FOLK[from]?.favour.to !== personId)
      throw new ConvexError('That is not for them.')
    const now = Date.now()
    await patchTown(ctx, household, (town) => ({
      favours: withoutFavour(town, user._id),
    }))
    const { thanks, favour } = { ...FOLK[personId], favour: FOLK[from].favour }
    const sender = knownTo(household, user._id, from)
    await remember(ctx, household, user._id, from, helped(sender, now))
    const taker = knownTo(household, user._id, personId)
    await remember(ctx, household, user._id, personId, {
      ...taker,
      likes: helped(taker, now).likes,
    })
    await patchHousehold(ctx, household, ({ wallet }) => ({
      wallet: wallet + TIP,
    }))
    await logEvent(
      ctx,
      household._id,
      `${name} brought ${nameOf(household, personId)} the ${favour.name} from ${nameOf(household, from)}.`,
      { kind: 'people', by: user._id, money: TIP },
    )
    await befriend(ctx, household, user._id, from)
    await befriend(ctx, household, user._id, personId)
    return { says: forSpecies(thanks, household.species), change: 1 }
  },
})

/** Gives a townsperson another name and look, for your flat only. */
export const restyle = mutation({
  args: { personId: v.string(), name: v.string(), look: lookValidator },
  returns: v.null(),
  handler: async (ctx, { personId, name, look }) => {
    const { household } = await requireHome(ctx)
    requirePerson(personId)
    const clean = cleanName(name)
    if (!clean)
      throw new ConvexError(`A name needs 1 to ${MAX_NAME} characters.`)
    if (!isWearable(look)) throw new ConvexError('That does not fit.')
    await patchTown(ctx, household, ({ changed }) => ({
      changed: { ...changed, [personId]: { name: clean, look } },
    }))
    return null
  },
})

/** They change back into who they were. */
export const unstyle = mutation({
  args: { personId: v.string() },
  returns: v.null(),
  handler: async (ctx, { personId }) => {
    const { household } = await requireHome(ctx)
    await patchTown(ctx, household, ({ changed }) => {
      const { [personId]: _gone, ...rest } = changed ?? {}
      return { changed: rest }
    })
    return null
  },
})

/** Something small that somebody left lying around. Counts once for a flat. */
export const findOne = mutation({
  args: { eggId: v.string() },
  returns: v.null(),
  handler: async (ctx, { eggId }) => {
    const { user, household, name } = await requireHome(ctx)
    const egg = findEgg(eggId)
    if (!egg) throw new ConvexError('There is nothing there.')
    if (townOf(household).eggs?.includes(eggId)) return null
    await patchTown(ctx, household, ({ eggs }) => ({
      eggs: [...(eggs ?? []), eggId],
    }))
    await patchHousehold(ctx, household, ({ wallet }) => ({
      wallet: wallet + EGG_MONEY,
    }))
    await logEvent(ctx, household._id, `${name} looked closely: ${egg.found}`, {
      kind: 'egg',
      by: user._id,
      money: EGG_MONEY,
    })
    return null
  },
})

export const leavePet = mutation({
  args: {},
  returns: reply,
  handler: async (ctx) => {
    const { user, household, name } = await requireHome(ctx)
    const { petName, species } = household
    if (petPlace(household).at !== 'flat')
      throw new ConvexError(`${petName} is not at home.`)
    await setPetPlace(ctx, household._id, { at: 'grandma' })
    await patchTown(ctx, household, () => ({ leftAt: Date.now() }))
    await logEvent(
      ctx,
      household._id,
      `${name} left ${petName} with ${nameOf(household, 'grandma')}.`,
      { kind: 'grandma', by: user._id },
    )
    return {
      says: forSpecies(
        'Come in, little one. What have they done to you? The cat is too thin.',
        species,
      ),
      change: 0,
    }
  },
})

export const fetchPet = mutation({
  args: {},
  returns: reply,
  handler: async (ctx) => {
    const { user, household, name } = await requireHome(ctx)
    const { petName, needs } = household
    if (petPlace(household).at !== 'grandma')
      throw new ConvexError(`${petName} is not here.`)
    const now = Date.now()
    await setPetPlace(ctx, household._id, { at: 'flat' })
    const spoiled =
      isSpoiled(townOf(household), now) &&
      needLevel('food', needs.food, now) < SPOILED_LEVEL
    await patchTown(ctx, household, () => ({
      leftAt: undefined,
      ...(spoiled ? { spoiledAt: now } : {}),
    }))
    if (spoiled) {
      const food = { level: SPOILED_LEVEL, at: now }
      await patchHousehold(ctx, household, (house) => ({
        needs: { ...house.needs, food },
      }))
      await scheduleNeedAlarm(ctx, household._id, 'food', food)
    }
    await logEvent(
      ctx,
      household._id,
      spoiled
        ? `${name} fetched ${petName} from ${nameOf(household, 'grandma')}, noticeably rounder.`
        : `${name} fetched ${petName} from ${nameOf(household, 'grandma')}.`,
      { kind: 'grandma', by: user._id },
    )
    return {
      says: spoiled
        ? 'I only gave a little something. Four times.'
        : 'Already? We had just started.',
      change: 0,
    }
  },
})

export const hooks: Hooks<'people'> = {
  /** Somebody you know thinks of you, one way or the other. */
  event: async (ctx, { userId, householdId }) => {
    const household = await ctx.db.get('households', householdId)
    if (!household) return false
    const known = townOf(household).known?.[userId] ?? {}
    const strong = TOWNSPEOPLE.filter(({ id }) => {
      const mood = moodOf(known[id] ?? STRANGER)
      return Object.hasOwn(FOLK, id) && mood !== 'fine'
    })
    if (strong.length === 0) return false
    const { id } = pick(strong)
    const name = nameOf(household, id)
    const isFriend = moodOf(known[id]) === 'friend'
    const text = isFriend
      ? `${name} left something sweet on your doormat.`
      : `${name} left a note on your door. It is two pages long.`
    if (isFriend) await heal(ctx, userId, 5)
    await patchTown(ctx, household, () => ({ news: { text, at: Date.now() } }))
    await logEvent(ctx, householdId, text, { kind: 'visit', by: userId })
    return true
  },
  /** People remember you, wherever you live. */
  movingOut: async (ctx, { userId, householdId }) => {
    const household = (await ctx.db.get('households', householdId))!
    const kept = townOf(household).known?.[userId]
    await patchTown(ctx, household, (town) => {
      const { [userId]: _left, ...known } = town.known ?? {}
      return { known, favours: withoutFavour(town, userId) }
    })
    return kept && { known: kept }
  },
  movedIn: async (ctx, { userId, householdId }, kept) => {
    const household = await ctx.db.get('households', householdId)
    const { known } = kept ?? {}
    if (!household || !known) return
    await patchTown(ctx, household, (town) => ({
      known: { ...town.known, [userId]: known },
    }))
  },
}
