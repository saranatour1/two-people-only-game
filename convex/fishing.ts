import { ConvexError, v } from 'convex/values'
import { rememberDeed } from './favourite'
import { requireHome } from './lib/access'
import { FULL_LEVEL, MAX_BOXES, needLevel } from './lib/catalog'
import * as rules from './lib/fishing'
import { mutation } from './lib/functions'
import { homeView } from './lib/homeView'
import type { Hooks, Resident } from './lib/features'
import type { MutationCtx } from './_generated/server'
import { logEvent, patchHousehold, scheduleNeedAlarm } from './lib/house'
import { withStock } from './lib/kitchen'
import { requirePet } from './lib/pet'
import { residentsOf } from './lib/residents'
import { canReport, reportFishing, tellPlayer } from './police'
import { jobDone } from './settle'
import { addTrash } from './trash'

export const hooks: Hooks<'fishing'> = {
  movingOut: async (ctx, { userId, householdId }) => {
    const household = await ctx.db.get('households', householdId)
    const { licences = [], warned = [] } = household?.fishing ?? {}
    const without = (list: typeof licences) =>
      list.filter((id) => id !== userId)
    if (!household || ![...licences, ...warned].includes(userId))
      return undefined
    await patchHousehold(ctx, household, {
      fishing: {
        ...household.fishing,
        licences: without(licences),
        warned: without(warned),
      },
    })
    return licences.includes(userId) ? { licence: true } : undefined
  },
  movedIn: async (ctx, { userId, householdId }, kept) => {
    if (!kept?.licence) return
    await patchHousehold(ctx, { _id: householdId }, ({ fishing = {} }) => ({
      fishing: {
        ...fishing,
        licences: [
          ...(fishing.licences ?? []).filter((id) => id !== userId),
          userId,
        ],
      },
    }))
  },
}

/** How far from the bank a browser may still think you are, in metres. */
const BANK_REACH_M = 4

const isAt = (
  water: rules.WaterId,
  spot: { place: string; x: number; z: number } | undefined,
) =>
  spot?.place === 'town' &&
  rules
    .findWater(water)
    .stands.some(
      ({ x, z }) => Math.hypot(x - spot.x, z - spot.z) < BANK_REACH_M,
    )

/** Writes down the tasks that are done now, and says so to whoever did it. */
async function announce(
  ctx: MutationCtx,
  { userId, householdId }: Resident,
  name: string,
  { done, pays }: ReturnType<typeof rules.payDoneTasks>,
) {
  if (!done.length) return
  const names = done.map((id) => rules.TASKS[id].name)
  const list = new Intl.ListFormat('en-GB').format(names)
  await tellPlayer(
    ctx,
    { userId, householdId },
    `${done.length > 1 ? 'Tasks' : 'Task'} done: ${list}. That is €${pays}${done.includes('heinz') ? ' and a golden rod' : ''}.`,
  )
  await logEvent(
    ctx,
    householdId,
    done.includes('heinz')
      ? `${name} caught Old Heinz, shook his fin and let him go. There is nothing left to prove on the Böhme, and a golden rod for each of you.`
      : `${name} did a job for the fish book: ${list}. It paid €${pays}.`,
    { kind: 'fishing', by: userId, money: pays },
  )
}

/**
 * Something is out of the water. The browser says which cast it was, and the
 * same cast always catches the same: see `biting`. Fish that got away are never
 * mentioned.
 */
export const land = mutation({
  args: {
    water: rules.waterIdValidator,
    power: v.number(),
    at: v.number(),
    fly: v.optional(v.boolean()),
    clean: v.optional(v.number()),
    glow: v.optional(v.boolean()),
    ready: v.optional(v.boolean()),
    keep: v.boolean(),
  },
  returns: v.null(),
  handler: async (ctx, { keep, ...cast }) => {
    const { user, household, name } = await requireHome(ctx)
    const { spot } = user
    const { fishing = {}, petName } = household
    if (!isAt(cast.water, spot))
      throw new ConvexError('You are not at the water.')
    if (
      !rules.isEquipped(cast, fishing) ||
      !rules.isBelievable(cast, fishing.last?.[user._id], Date.now())
    )
      throw new ConvexError('That one got away.')

    const caught = rules.catchOf({ ...cast, by: user._id })
    const { kind, cm } = caught
    const { name: fish, junk, old, pays = 0 } = rules.kindOf(kind)
    const bucket = fishing.bucket ?? []
    const isKept = keep && !junk && !old
    if (isKept && bucket.length >= rules.BUCKET_HOLDS)
      throw new ConvexError('The bucket is full.')
    const isBox = keep && kind === 'box' && household.boxes < MAX_BOXES
    const news = rules.newsOf(fishing.book, caught)
    const book = rules.withCatchInBook(fishing.book, caught, user._id)
    const clean = rules.riverCleanness(book)
    const prize =
      clean > rules.riverCleanness(fishing.book)
        ? rules.TRASH_FOR_CLEANER_RIVER[clean - 1].pays
        : 0
    const ticked = rules.payDoneTasks({
      ...fishing,
      book,
      bucket: isKept ? [...bucket, caught] : bucket,
      last: { ...fishing.last, [user._id]: cast.at },
    })
    const money = (isBox ? 0 : pays) + prize + ticked.pays
    await patchHousehold(ctx, household, {
      fishing: ticked.fishing,
      ...(isBox && { boxes: household.boxes + 1 }),
      ...(money > 0 && { wallet: household.wallet + money }),
    })
    const about = { kind: 'fishing', by: user._id }
    if (isBox)
      await logEvent(
        ctx,
        household._id,
        `${name} fished a cardboard box out of the Böhme. ${petName} will be delighted.`,
        about,
      )
    else if (news)
      await logEvent(
        ctx,
        household._id,
        junk
          ? `${name} went fishing and caught this: ${fish.toLowerCase()}.`
          : news === 'record'
            ? `${name} caught a bigger ${fish.toLowerCase()} than ever: ${cm} cm.`
            : `${name} caught your first ${fish.toLowerCase()}: ${cm} cm.`,
        about,
      )
    if (prize)
      await logEvent(
        ctx,
        household._id,
        `${name} pulled piece of trash number ${rules.trashIn(book)} out of the Böhme. The town says thank you with €${prize}, and the salmon have heard about it.`,
        about,
      )
    const who = { userId: user._id, householdId: household._id }
    await announce(ctx, who, name, ticked)
    return null
  },
})

/**
 * The warden stands behind you, says the browser. The server knows as well as it
 * does when he is there, and what it comes to.
 */
export const check = mutation({
  args: { water: rules.waterIdValidator },
  returns: v.union(v.null(), v.literal('warned'), v.literal('caught')),
  handler: async (ctx, { water }) => {
    const { user, household, name } = await requireHome(ctx)
    const { fishing = {}, wallet } = household
    const now = Date.now()
    if (!isAt(water, user.spot) || rules.isAllowed(water, fishing, user._id))
      return null
    const place = rules.findWater(water)
    const warden = rules.wardenAt(household._id, place, now)
    const verdict = rules.caughtByWarden(warden, fishing, user._id)
    if (!warden || !verdict) return null
    const who = { userId: user._id, householdId: household._id }
    const met = { ...fishing.met, [user._id]: warden.round }
    if (verdict === 'warned') {
      await patchHousehold(ctx, household, {
        fishing: {
          ...fishing,
          met,
          warned: [...(fishing.warned ?? []), user._id],
        },
      })
      await tellPlayer(
        ctx,
        who,
        place.closed
          ? 'The warden points at the sign. This time he only reads it out to you.'
          : 'The warden asks for your licence. This time he only asks. The test is in the Fish app.',
      )
      return verdict
    }
    const hasPolice = canReport(household, user._id)
    const fine = hasPolice
      ? 0
      : Math.min(wallet, rules.WARDEN_FINE_WITHOUT_POLICE)
    const fish = fishing.bucket?.length ?? 0
    await patchHousehold(ctx, household, {
      fishing: { ...fishing, met, bucket: [] },
      wallet: wallet - fine,
    })
    const lost = fish ? ' His dachshund has eaten what was in your bucket.' : ''
    if (hasPolice)
      await reportFishing(
        ctx,
        who,
        `Caught. The warden is calling the police.${lost}`,
        place.closed ? 'poaching' : 'fishing',
      )
    else
      await tellPlayer(
        ctx,
        who,
        `Caught.${fine ? ` That is €${fine}, says the warden.` : ' The warden writes down your name.'}${lost}`,
      )
    await logEvent(
      ctx,
      household._id,
      place.closed
        ? `The warden caught ${name} at the Tiergarten pond, right next to the sign.`
        : `The warden caught ${name} on the Böhme without a licence.`,
      { kind: 'fishing', by: user._id, ...(fine > 0 && { money: -fine }) },
    )
    return verdict
  },
})

/** The test for the licence. Returns the answer that is wrong, or null. */
export const takeTest = mutation({
  args: { answers: v.array(v.number()) },
  returns: v.union(v.null(), v.number()),
  handler: async (ctx, { answers }) => {
    const { user, household, name } = await requireHome(ctx)
    const { fishing = {}, wallet } = household
    const licences = fishing.licences ?? []
    if (licences.includes(user._id))
      throw new ConvexError('You have a licence already.')
    const wrong = rules.wrongAnswer(answers)
    if (wrong !== null) return wrong
    if (wallet < rules.LICENCE_FEE)
      throw new ConvexError(`You are €${rules.LICENCE_FEE - wallet} short.`)
    const ticked = rules.payDoneTasks({
      ...fishing,
      licences: [...licences, user._id],
    })
    await patchHousehold(ctx, household, {
      wallet: wallet - rules.LICENCE_FEE + ticked.pays,
      fishing: ticked.fishing,
    })
    await logEvent(
      ctx,
      household._id,
      `${name} passed the fishing test. The photo on the licence looks a bit like a carp.`,
      { kind: 'fishing', by: user._id, money: -rules.LICENCE_FEE },
    )
    await announce(
      ctx,
      { userId: user._id, householdId: household._id },
      name,
      ticked,
    )
    return null
  },
})

/** Tells the police about your partner, who fishes where they may not. */
export const report = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household } = await requireHome(ctx)
    const partner = (await residentsOf(ctx, household._id)).find(
      ({ _id }) => _id !== user._id,
    )
    const water = rules.WATERS.find(({ id }) => isAt(id, partner?.spot))
    if (!partner?.online || !water)
      throw new ConvexError('Nobody is fishing there any more.')
    const isPond = rules.findWater(water.id).closed
    if (rules.isAllowed(water.id, household.fishing ?? {}, partner._id))
      throw new ConvexError(`${partner.name} has a licence. How annoying.`)
    if (!canReport(household, partner._id))
      throw new ConvexError('The police know about it.')
    await reportFishing(
      ctx,
      { userId: partner._id, householdId: household._id },
      isPond
        ? 'Somebody called the police: that pond belongs to the otters.'
        : 'Somebody called the police: you have no fishing licence.',
      isPond ? 'poaching' : 'fishing',
    )
    // Who it was is for the two of you to find out.
    await logEvent(
      ctx,
      household._id,
      `Somebody told the police that ${partner.name ?? 'someone'} fishes ${isPond ? 'in the Tiergarten' : 'without a licence'}. They did not give their name.`,
      { kind: 'fishing' },
    )
    return null
  },
})

/** Something from the tackle shop, for both of you. */
export const buy = mutation({
  args: { id: rules.tackleIdValidator },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const { user, household, name } = await requireHome(ctx)
    const { fishing = {}, wallet } = household
    const tackle = fishing.tackle ?? []
    if (tackle.includes(id)) throw new ConvexError('You two have one already.')
    const { name: thing, price } = rules.TACKLE[id]
    if (price === null) throw new ConvexError('Nobody sells that.')
    if (wallet < price)
      throw new ConvexError(`You are €${price - wallet} short.`)
    await patchHousehold(ctx, household, {
      wallet: wallet - price,
      fishing: { ...fishing, tackle: [...tackle, id] },
    })
    await logEvent(
      ctx,
      household._id,
      `${name} bought a ${thing.toLowerCase()} for €${price}. It was a sensible decision, says ${name}.`,
      { kind: 'fishing', by: user._id },
    )
    return null
  },
})

/** A fish from the bucket, at the bowl. Only the pet knows what it thinks of it. */
export const serve = mutation({
  args: { kind: v.string(), cm: v.number() },
  returns: rules.verdictValidator,
  handler: async (ctx, { kind, cm }) => {
    const { user, household, name } = await requireHome(ctx)
    requirePet(household)
    const { _id, petName, fishing = {}, needs } = household
    const bucket = fishing.bucket ?? []
    const index = bucket.findIndex((one) => one.kind === kind && one.cm === cm)
    if (index < 0 || !rules.isCatch(kind))
      throw new ConvexError('Your partner was faster.')
    const now = Date.now()
    const level = needLevel('food', needs.food, now)
    if (level >= FULL_LEVEL)
      throw new ConvexError(`${petName} is full. Save it for later.`)

    const verdict = rules.petVerdictOn(_id, kind)
    const page = fishing.book?.[kind]
    const isEaten = verdict !== 'refused'
    const food = isEaten
      ? {
          level: Math.min(100, level + rules.mealOf({ kind, cm }, verdict)),
          at: now,
        }
      : needs.food
    const ticked = rules.payDoneTasks({
      ...fishing,
      bucket: bucket.filter((_, at) => at !== index),
      ...(page && {
        book: { ...fishing.book, [kind]: { ...page, pet: verdict } },
      }),
    })
    await patchHousehold(ctx, household, {
      fishing: ticked.fishing,
      ...(ticked.pays > 0 && { wallet: household.wallet + ticked.pays }),
      needs: { ...needs, food },
      lastReaction: { kind: verdict, itemId: 'fish', at: now },
    })
    await rememberDeed(ctx, _id, user._id, verdict)
    if (isEaten) {
      await addTrash(ctx, _id, 'fishbones')
      await scheduleNeedAlarm(ctx, _id, 'food', food)
      await jobDone(ctx, _id, user._id, 'feed')
    }
    const fish = rules.kindOf(kind).name.toLowerCase()
    await logEvent(
      ctx,
      _id,
      {
        loved: `${petName} ate the ${fish} that ${name} caught, and then the smell of it.`,
        ate: `${petName} ate the ${fish} that ${name} caught. No thanks were given.`,
        refused: `${name} caught a ${fish} for ${petName} with their own hands. ${petName} would like something from a tin.`,
      }[verdict],
      { kind: 'meal', by: user._id },
    )
    await announce(ctx, { userId: user._id, householdId: _id }, name, ticked)
    return verdict
  },
})

/** A fish from the bucket, cut up at the sink. Says how many fillets it gave. */
export const fillet = mutation({
  args: { kind: v.string(), cm: v.number() },
  returns: v.number(),
  handler: async (ctx, { kind, cm }) => {
    const { user, household } = await requireHome(ctx)
    if (user.spot?.place !== 'flat')
      throw new ConvexError('You are not in the flat.')
    const { fishing = {}, kitchen = {}, petName } = household
    const bucket = fishing.bucket ?? []
    const index = bucket.findIndex((one) => one.kind === kind && one.cm === cm)
    if (index < 0 || !rules.isCatch(kind))
      throw new ConvexError('Your partner was faster.')
    const { food, count } = rules.filletsOf({ kind, cm })
    if (count === 0)
      throw new ConvexError(
        `There is nothing on it but fish. Give it to ${petName} whole.`,
      )
    await patchHousehold(ctx, household, {
      fishing: { ...fishing, bucket: bucket.filter((_, at) => at !== index) },
      kitchen: withStock(kitchen, food, count),
    })
    await addTrash(ctx, household._id, 'fishbones')
    return count
  },
})

/** The fish book and the bucket, which belong to both of you. */
export const view = homeView({
  returns: v.object({
    book: v.record(
      v.string(),
      v.object({
        count: v.number(),
        cm: v.number(),
        by: v.id('users'),
        pet: v.optional(rules.verdictValidator),
      }),
    ),
    bucket: v.array(v.object({ kind: v.string(), cm: v.number() })),
    tackle: v.array(rules.tackleIdValidator),
    licences: v.array(v.id('users')),
    tasks: v.array(v.string()),
  }),
  of: ({ fishing }) => ({
    book: fishing?.book ?? {},
    bucket: fishing?.bucket ?? [],
    tackle: fishing?.tackle ?? [],
    licences: fishing?.licences ?? [],
    tasks: fishing?.tasks ?? [],
  }),
})
