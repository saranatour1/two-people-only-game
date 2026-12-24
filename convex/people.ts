import { ConvexError, v } from 'convex/values'
import type { Infer } from 'convex/values'
import type { Doc, Id } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import { requireHome } from './lib/access'
import { REFILL_MS, bowlIn } from './lib/bowl'
import { learn } from './lib/cookbook'
import { arrivedIn, isHere } from './lib/arrivals'
import { MAX_BOXES, needLevel } from './lib/catalog'
import { RANTS, cookiesValidator } from './lib/cookies'
import { EMPTIES, drinkOf } from './lib/empties'
import {
  ERRAND_PLACES,
  errandOf,
  findErrand,
  isErrandPlace,
  isOpen,
} from './lib/errands'
import type { Errand } from './lib/errands'
import type { Hooks } from './lib/features'
import { internalMutation, mutation } from './lib/functions'
import { logEvent, patchHousehold, scheduleNeedAlarm } from './lib/house'
import { blobLook, isWearable, lookValidator } from './lib/look'
import {
  EGG_MONEY,
  FOLK,
  GRANDMA_MENTIONS_POLICE_MS,
  MAX_NAME,
  SPOILED_LEVEL,
  STRANGER,
  cleanName,
  findEgg,
  withSpeciesName,
  afterGreeting,
  helped,
  withFlatsNames,
  isFurious,
  isSpoiled,
  knownValidator,
  levelOf,
  moodOf,
  payFor,
  grandmaSawLine,
  teased,
  afterSmallFavour,
  wantsHelp,
} from './lib/people'
import type { Known } from './lib/people'
import { petPlace, setPetPlace } from './lib/pet'
import { heal, offend } from './lib/players'
import { TOWNSPEOPLE, findTownsperson } from './lib/townspeople'
import { soothedByTown } from './obsessions'
import { gather } from './sleep'
import type * as people from './lib/people'
import { homeQuery, homeView } from './lib/homeView'

type Home = Doc<'households'>
type Town = Infer<typeof people.home>

export const townOf = (household: Home): Town => household.people ?? {}
export const knownTo = (
  household: Home,
  userId: Id<'users'>,
  personId: string,
): Known => townOf(household).known?.[userId]?.[personId] ?? STRANGER

/** Works from what is stored now, so two changes in one mutation both count. */
export const patchTown = (
  ctx: MutationCtx,
  household: Pick<Home, '_id'>,
  change: (town: Town) => Partial<Town>,
) =>
  patchHousehold(ctx, household, (now) => {
    const town = townOf(now)
    return { people: { ...town, ...change(town) } }
  })

export const remember = (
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

const without = <T>(
  all: Record<Id<'users'>, T> | undefined,
  userId: Id<'users'>,
) => {
  const { [userId]: _gone, ...rest } = all ?? {}
  return rest
}

function requirePerson(personId: string) {
  const person = findTownsperson(personId)
  if (!person || !Object.hasOwn(FOLK, personId))
    throw new ConvexError('Nobody here knows who that is.')
  return { ...person, ...FOLK[personId] }
}

/** The name this flat gave them. */
export const nameOf = (household: Home, personId: string) =>
  townOf(household).changed?.[personId]?.name ??
  findTownsperson(personId)?.name ??
  'Someone'

/** A new friend leaves something on the doormat, once for every player. */
async function giveFriendsPresent(
  ctx: MutationCtx,
  household: Home,
  userId: Id<'users'>,
  personId: string,
): Promise<void> {
  const now = (await ctx.db.get('households', household._id))!
  const known = knownTo(now, userId, personId)
  if (known.gifted || moodOf(known) !== 'friend') return
  const { gift } = FOLK[personId]
  const { money = 0, heal: health = 0, box } = gift
  // No room for it yet. They keep it until you bring them something again.
  if (box && now.boxes >= MAX_BOXES) return
  const text = withFlatsNames(gift.text, townOf(now).changed)
  await remember(ctx, now, userId, personId, { ...known, gifted: true })
  const at = Date.now()
  // Two people can become a friend with the same favour.
  await patchTown(ctx, now, ({ news }) => ({
    news: { text: news?.at === at ? `${news.text} ${text}` : text, at },
  }))
  if (money || box)
    await patchHousehold(ctx, now, ({ wallet, boxes }) => ({
      wallet: wallet + money,
      boxes: box ? boxes + 1 : boxes,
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
export const view = homeView({
  returns: v.object({
    known: v.record(v.string(), knownValidator),
    changed: v.record(
      v.string(),
      v.object({ name: v.string(), look: v.optional(lookValidator) }),
    ),
    eggs: v.array(v.string()),
    empties: v.record(v.string(), v.number()),
    /** The errand you are on. */
    favour: v.union(v.null(), v.string()),
    /** The last one somebody asked you for. It may be too late for it. */
    ask: v.union(v.null(), v.object({ errand: v.string(), at: v.number() })),
    news: v.union(v.null(), v.object({ text: v.string(), at: v.number() })),
    /** When you took the pet back from grandma, and rang at her door. */
    fetchedAt: v.number(),
    rangAt: v.number(),
    cookies: v.union(v.null(), cookiesValidator),
    /** When one of you last made her furious. */
    furiousAt: v.number(),
  }),
  of: (household, userId) => {
    const { known, changed, eggs, favours, asks, news, fetchedAt, rangAt } =
      townOf(household)
    const { cookies, empties } = townOf(household)
    return {
      known: known?.[userId] ?? {},
      changed: Object.fromEntries(
        Object.entries(changed ?? {}).map(([id, { name, look }]) => [
          id,
          { name, look: blobLook(look) ?? undefined },
        ]),
      ),
      eggs: eggs ?? [],
      empties: empties ?? {},
      favour: favours?.[userId] ?? null,
      ask: asks?.[userId] ?? null,
      news: news ?? null,
      fetchedAt: fetchedAt ?? 0,
      rangAt: rangAt ?? 0,
      cookies: cookies ?? null,
      furiousAt: Math.max(
        0,
        ...Object.values(known ?? {}).map(
          ({ grandma }) => grandma?.furiousAt ?? 0,
        ),
      ),
    }
  },
})
export const town = homeQuery(view)

export const reply = v.object({
  says: v.string(),
  /** How they say it. */
  feels: v.union(
    v.literal('glad'),
    v.literal('fine'),
    v.literal('cross'),
    v.literal('furious'),
  ),
  /** Whether they like you more than before, and let you know it. */
  liked: v.boolean(),
})

/** A line in the words of this flat: its pet, and its names for people. */
export const inWordsOfFlat = (
  household: Home,
  line: string,
  feels: Infer<typeof reply>['feels'] = 'fine',
  liked = false,
): Infer<typeof reply> => ({
  says: withFlatsNames(
    withSpeciesName(line, household.species),
    townOf(household).changed,
  ),
  feels,
  liked,
})

export const pick = <T>(list: ReadonlyArray<T>) =>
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
  return grandmaSawLine(
    latest.filter(({ by }) => by === userId).map(({ kind }) => kind),
    Boolean(
      household.players?.[userId]?.offences?.some(
        ({ at }) => Date.now() - at < GRANDMA_MENTIONS_POLICE_MS,
      ),
    ),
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

    // There is no talking to her now, and a hello does not help.
    if (how !== 'tease' && isFurious(before, Date.now()))
      return inWordsOfFlat(household, pick(RANTS), 'furious')
    if (how === 'tease') {
      const after = teased(before)
      if (after.likes !== before.likes)
        await remember(ctx, household, user._id, personId, after)
      // In Germany this is an actual crime.
      if (mood === 'fedUp') await offend(ctx, user._id, 'insult')
      return inWordsOfFlat(
        household,
        mood === 'fedUp' ? person.cold : person.hurt,
        'cross',
      )
    }
    if (how === 'greet') {
      const after = afterGreeting(before, Date.now())
      if (after !== before)
        await remember(ctx, household, user._id, personId, after)
      if (mood === 'fedUp')
        return inWordsOfFlat(household, person.cold, 'cross')
      return inWordsOfFlat(
        household,
        levelOf(before).id === 'best-friend'
          ? pick([person.best, person.warm])
          : mood === 'friend'
            ? person.warm
            : pick(HELLOS),
        'glad',
        after.likes > before.likes,
      )
    }
    // Being listened to helps, whatever it is about.
    await soothedByTown(ctx, user._id, personId)
    if (mood === 'fedUp') return inWordsOfFlat(household, person.cold, 'cross')
    // Grandma would rather talk about you.
    const seen =
      personId === 'grandma' && Math.random() < 0.6
        ? await gossip(ctx, household, user._id)
        : null
    return inWordsOfFlat(household, seen ?? pick(person.opinions))
  },
})

const HELLOS = ['Moin.', 'Moin moin.', 'Na?', 'Tach.', 'Moin. Cold today.']

/** Says yes to an errand. A new one replaces the last one. */
export const takeFavour = mutation({
  args: { errandId: v.string() },
  returns: reply,
  handler: async (ctx, { errandId }) => {
    const { user, household } = await requireHome(ctx)
    const errand = findErrand(errandId)
    if (!errand) throw new ConvexError('Nobody has asked for that.')
    const { cold } = requirePerson(errand.from)
    const known = knownTo(household, user._id, errand.from)
    if (moodOf(known) === 'fedUp') throw new ConvexError(cold)
    if (!wantsHelp(known, Date.now()))
      throw new ConvexError('Nothing to do right now. Come back later.')
    await patchTown(ctx, household, (town) => ({
      favours: { ...town.favours, [user._id]: errandId },
      asks: without(town.asks, user._id),
    }))
    return inWordsOfFlat(household, errand.ask)
  },
})

/** Says no to whoever asked over the phone. Nobody minds. */
export const declineFavour = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household } = await requireHome(ctx)
    await patchTown(ctx, household, ({ asks }) => ({
      asks: without(asks, user._id),
    }))
    return null
  },
})

/** What the diary says about an errand that is done. */
function errandLine(
  household: Home,
  name: string,
  { from, to, name: thing }: Errand,
) {
  const sender = nameOf(household, from)
  if (from === to) return `${name} fetched the ${thing} for ${sender}.`
  return isErrandPlace(to)
    ? `${name} took the ${thing} to ${ERRAND_PLACES[to].name} for ${sender}.`
    : `${name} brought ${nameOf(household, to)} the ${thing} from ${sender}.`
}

/**
 * Brings it where it belongs: to a person or a place, by its id. Whoever asked
 * pays and likes you for it, and so does whoever gets it.
 */
export const handOver = mutation({
  args: { to: v.string() },
  returns: reply,
  handler: async (ctx, { to }) => {
    const { user, household, name } = await requireHome(ctx)
    const errand = findErrand(townOf(household).favours?.[user._id])
    if (errand?.to !== to) throw new ConvexError('That does not go there.')
    const { from, there } = errand
    const now = Date.now()
    await patchTown(ctx, household, ({ favours }) => ({
      favours: without(favours, user._id),
    }))
    const sender = knownTo(household, user._id, from)
    // Agreed on before this favour made you better friends.
    const pay = payFor(errand, sender)
    await remember(ctx, household, user._id, from, helped(sender, now))
    const taker = isErrandPlace(to) || to === from ? null : to
    if (taker) {
      const known = knownTo(household, user._id, taker)
      await remember(ctx, household, user._id, taker, {
        ...known,
        likes: helped(known, now).likes,
      })
    }
    await patchHousehold(ctx, household, ({ wallet }) => ({
      wallet: wallet + pay,
    }))
    await logEvent(ctx, household._id, errandLine(household, name, errand), {
      kind: 'people',
      by: user._id,
      money: pay,
    })
    await giveFriendsPresent(ctx, household, user._id, from)
    if (taker) await giveFriendsPresent(ctx, household, user._id, taker)
    await learn(ctx, { householdId: household._id, userId: user._id }, 'favour')
    return inWordsOfFlat(
      household,
      there?.done ?? FOLK[to].thanks,
      'glad',
      true,
    )
  },
})

/** Takes the bottle somebody has finished, for the Pfand on it. */
export const takeEmpty = mutation({
  args: { personId: v.string() },
  returns: reply,
  handler: async (ctx, { personId }) => {
    const { user, household } = await requireHome(ctx)
    const { cold } = requirePerson(personId)
    if (user.spot?.place !== 'town') throw new ConvexError('Get a bit closer.')
    if (moodOf(knownTo(household, user._id, personId)) === 'fedUp')
      throw new ConvexError(cold)
    const taken = townOf(household).empties?.[personId]
    const drink = drinkOf(personId, Date.now(), taken)
    if (!drink) throw new ConvexError('The bottle is gone.')
    if (!drink.isEmpty) throw new ConvexError('They are still drinking.')
    await gather(ctx, household, user, [drink.bottle])
    await patchTown(ctx, household, ({ empties }) => ({
      empties: { ...empties, [personId]: drink.round },
    }))
    return inWordsOfFlat(household, EMPTIES[personId].says, 'glad')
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
    await logEvent(
      ctx,
      household._id,
      `${name} looked closely: ${withFlatsNames(egg.found, townOf(household).changed)}`,
      {
        kind: 'egg',
        by: user._id,
        money: EGG_MONEY,
      },
    )
    return null
  },
})

/** Grandma's bell. The door opens for both of you. */
export const ring = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { household } = await requireHome(ctx)
    await patchTown(ctx, household, () => ({ rangAt: Date.now() }))
    return null
  },
})

export const leavePet = mutation({
  args: {},
  returns: reply,
  handler: async (ctx) => {
    const { user, household, name } = await requireHome(ctx)
    const { petName } = household
    if (isFurious(knownTo(household, user._id, 'grandma'), Date.now()))
      throw new ConvexError(
        'She minds nobody’s pet today. She has crumbs to sweep.',
      )
    if (petPlace(household).at !== 'flat')
      throw new ConvexError(`${petName} cannot come along right now.`)
    await setPetPlace(ctx, household._id, { at: 'grandma' })
    await patchTown(ctx, household, () => ({ leftAt: Date.now() }))
    await logEvent(
      ctx,
      household._id,
      `${name} left ${petName} with ${nameOf(household, 'grandma')}.`,
      { kind: 'grandma', by: user._id },
    )
    return inWordsOfFlat(
      household,
      'Come in, little one. What have they done to you? The cat is too thin.',
      'glad',
    )
  },
})

/** Her bowl, washed. She is glad, and it does not stay empty for long. */
export const returnBowl = mutation({
  args: {},
  returns: reply,
  handler: async (ctx) => {
    const { user, household, name } = await requireHome(ctx)
    const now = Date.now()
    if (bowlIn(household, now) !== 'clean')
      throw new ConvexError('Wash it up first.')
    await patchHousehold(ctx, household, ({ kitchen }) => ({
      kitchen: { ...kitchen, bowl: { fullAt: now + REFILL_MS } },
    }))
    const known = knownTo(household, user._id, 'grandma')
    await remember(ctx, household, user._id, 'grandma', afterSmallFavour(known))
    await logEvent(
      ctx,
      household._id,
      `${name} washed up ${nameOf(household, 'grandma')}'s bowl and brought it back.`,
      { kind: 'grandma', by: user._id },
    )
    await giveFriendsPresent(ctx, household, user._id, 'grandma')
    await learn(ctx, { householdId: household._id, userId: user._id }, 'bowl')
    return moodOf(known) === 'fedUp'
      ? inWordsOfFlat(household, 'Hm. At least it is clean.')
      : inWordsOfFlat(
          household,
          'My bowl! And clean, even under the rim. I will fill it again.',
          'glad',
          true,
        )
  },
})

/** Grandma hears a hungry pet through the wall. She feeds it and keeps it. */
export const rescue = internalMutation({
  args: { householdId: v.id('households'), setAt: v.number() },
  returns: v.null(),
  handler: async (ctx, { householdId, setAt }) => {
    const household = await ctx.db.get('households', householdId)
    // Somebody has fed it, nobody is playing, or it is not there to be taken.
    if (
      household?.needs.food.at !== setAt ||
      household.clock?.pausedAt !== undefined ||
      petPlace(household).at !== 'flat'
    )
      return null
    const { petName } = household
    const grandma = nameOf(household, 'grandma')
    const at = Date.now()
    await setPetPlace(ctx, householdId, { at: 'grandma' })
    await patchTown(ctx, household, () => ({
      leftAt: at,
      // This was the meal. There is no second one for being late.
      spoiledAt: at,
      news: {
        text: `${grandma} has taken ${petName} in. It was starving.`,
        at,
      },
    }))
    const food = { level: SPOILED_LEVEL, at }
    await patchHousehold(ctx, household, ({ needs }) => ({
      needs: { ...needs, food },
    }))
    await scheduleNeedAlarm(ctx, householdId, 'food', food)
    await logEvent(
      ctx,
      householdId,
      `${grandma} heard ${petName} through the wall. It is with her now, and it is eating.`,
      { kind: 'grandma' },
    )
    return null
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
      fetchedAt: now,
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
    return inWordsOfFlat(
      household,
      spoiled
        ? 'I only gave a little something. Four times.'
        : 'Already? We had just started.',
    )
  },
})

/** How often it is a favour, for someone who also has friends or enemies. */
const CHANCE_OF_FAVOUR = 0.6

/** Somebody has a small job for a player, and calls them about it. */
async function askFavour(
  ctx: MutationCtx,
  household: Home,
  userId: Id<'users'>,
): Promise<boolean> {
  if (!isHere(arrivedIn(household), 'favours')) return false
  const now = Date.now()
  const { known, favours, asks } = townOf(household)
  const open = asks?.[userId]
  // One thing at a time.
  if (favours?.[userId] || (open && isOpen(open, now))) return false
  const errands = TOWNSPEOPLE.flatMap(({ id }) =>
    wantsHelp(known?.[userId]?.[id] ?? STRANGER, now)
      ? (errandOf(id, now) ?? [])
      : [],
  )
  if (errands.length === 0) return false
  await patchTown(ctx, household, (town) => ({
    asks: { ...town.asks, [userId]: { errand: pick(errands).id, at: now } },
  }))
  return true
}

export const hooks: Hooks<'people'> = {
  /** Somebody needs a favour, or thinks of you, one way or the other. */
  event: async (ctx, { userId, householdId }) => {
    const household = await ctx.db.get('households', householdId)
    if (!household) return false
    if (
      Math.random() < CHANCE_OF_FAVOUR &&
      (await askFavour(ctx, household, userId))
    )
      return true
    const known = townOf(household).known?.[userId] ?? {}
    const strong = TOWNSPEOPLE.filter(({ id }) => {
      const mood = moodOf(known[id] ?? STRANGER)
      return Object.hasOwn(FOLK, id) && mood !== 'fine'
    })
    if (strong.length === 0) return askFavour(ctx, household, userId)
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
      return {
        known: without(town.known, userId),
        favours: without(town.favours, userId),
        asks: without(town.asks, userId),
      }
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
