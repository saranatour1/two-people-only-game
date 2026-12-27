import { ConvexError, v } from 'convex/values'
import { rememberDeed } from './favourite'
import { homeTimeIn, requireHome, requireOpen } from '../lib/access'
import { FULL_LEVEL, MAX_BOXES, needLevel } from '../lib/catalog'
import { PUB, isAtCounter } from '../lib/drinks'
import * as rules from '../lib/fishing'
import { mutation } from '../lib/functions'
import { homeView } from '../lib/homeView'
import type { Hooks, Resident } from '../lib/features'
import type { MutationCtx } from '../_generated/server'
import { logEvent, scheduleNeedAlarm } from '../lib/house'
import { withStock } from '../lib/kitchen'
import { requirePet } from '../lib/pet'
import { residentsOf } from '../lib/residents'
import { canReport, reportFishing, tellPlayer } from './police'
import { jobDone } from './settle'
import { addTrash } from './trash'
import { getHousehold, patchHousehold } from '../lib/household'
import { requireMoney } from '../lib/money'

export const hooks: Hooks<'fishing'> = {
  movingOut: async (ctx, { userId, householdId }) => {
    const household = await getHousehold(ctx, householdId, 'fishing')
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
    await patchHousehold(
      ctx,
      { _id: householdId },
      'fishing',
      ({ fishing = {} }) => ({
        fishing: {
          ...fishing,
          licences: [
            ...(fishing.licences ?? []).filter((id) => id !== userId),
            userId,
          ],
        },
      }),
    )
  },
}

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

const listed = (names: ReadonlyArray<string>) =>
  new Intl.ListFormat('en-GB').format(names)

async function announce(
  ctx: MutationCtx,
  { userId, householdId }: Resident,
  name: string,
  { done, pays }: ReturnType<typeof rules.payDoneTasks>,
  unlocked: ReadonlyArray<rules.UnlockId> = [],
) {
  const news: Array<string> = []
  if (done.length) {
    const list = listed(done.map((id) => rules.TASKS[id].name))
    news.push(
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
  if (unlocked.length) {
    const things = listed(
      unlocked.map((id) => rules.TACKLE[id].name.toLowerCase()),
    )
    news.push(`Unlocked for both of you: ${things}.`)
    await logEvent(
      ctx,
      householdId,
      `${name} unlocked something for fishing: ${things}.`,
      { kind: 'fishing', by: userId },
    )
  }
  if (news.length)
    await tellPlayer(ctx, { userId, householdId }, news.join(' '))
}

const land = mutation({
  args: {
    water: rules.waterIdValidator,
    power: v.number(),
    at: v.number(),
    fly: v.optional(v.boolean()),
    clean: v.optional(v.number()),
    glow: v.optional(v.boolean()),
    cheese: v.optional(v.boolean()),
    map: v.optional(v.boolean()),
    boilies: v.optional(v.boolean()),
    ready: v.optional(v.boolean()),
    keep: v.boolean(),
  },
  handler: async (ctx, { keep, ...cast }) => {
    const { user, household, name } = await requireHome(ctx, 'fishing')
    const { spot } = user
    const { fishing = {}, petName } = household
    if (!isAt(cast.water, spot))
      throw new ConvexError('You are not at the water.')
    if (
      !rules.isEquipped(cast, fishing) ||
      !rules.isBelievable(cast, fishing.last?.[user._id], Date.now())
    )
      throw new ConvexError('That one got away.')

    const caught = rules.catchOf({
      ...cast,
      by: user._id,
      homeTime: await homeTimeIn(ctx, household, cast.at),
    })
    const { kind, cm } = caught
    const { name: fish, junk, old } = rules.kindOf(kind)
    const bucket = fishing.bucket ?? []
    const isKept = keep && !junk && !old
    if (isKept && bucket.length >= rules.bucketHolds(fishing.tackle))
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
    const { fishing: after, unlocked } = rules.unlockTackle(ticked.fishing)
    const pays = isBox ? 0 : rules.payFor(kind, fishing.tackle)
    const money = pays + prize + ticked.pays
    await patchHousehold(ctx, household, {
      fishing: after,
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
    await announce(ctx, who, name, ticked, unlocked)
    return null
  },
})

const check = mutation({
  args: { water: rules.waterIdValidator },
  handler: async (ctx, { water }) => {
    const { user, household, name } = await requireHome(
      ctx,
      'police',
      'favourite',
      'fishing',
    )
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

const takeTest = mutation({
  args: { answers: v.array(v.number()) },
  handler: async (ctx, { answers }) => {
    const { user, household, name } = await requireHome(ctx, 'fishing')
    const { fishing = {}, wallet } = household
    const licences = fishing.licences ?? []
    if (licences.includes(user._id))
      throw new ConvexError('You have a licence already.')
    const wrong = rules.wrongAnswer(answers)
    if (wrong !== null) return wrong
    requireMoney(household, rules.LICENCE_FEE)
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

const report = mutation({
  args: {},
  handler: async (ctx) => {
    const { user, household } = await requireHome(
      ctx,
      'police',
      'favourite',
      'fishing',
    )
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
    await logEvent(
      ctx,
      household._id,
      `Somebody told the police that ${partner.name ?? 'someone'} fishes ${isPond ? 'in the Tiergarten' : 'without a licence'}. They did not give their name.`,
      { kind: 'fishing' },
    )
    return null
  },
})

const buy = mutation({
  args: { id: rules.tackleIdValidator },
  handler: async (ctx, { id }) => {
    const { user, household, name } = await requireHome(ctx, 'fishing')
    const { fishing = {}, wallet } = household
    const tackle = fishing.tackle ?? []
    if (tackle.includes(id)) throw new ConvexError('You two have one already.')
    const { name: thing, price } = rules.TACKLE[id]
    if (price === null) throw new ConvexError('Nobody sells that.')
    requireMoney(household, price)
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

const serve = mutation({
  args: { kind: v.string(), cm: v.number() },
  handler: async (ctx, { kind, cm }) => {
    const { user, household, name } = await requireHome(
      ctx,
      'bath',
      'fishing',
      'petAt',
      'needs',
    )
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

const fillet = mutation({
  args: { kind: v.string(), cm: v.number() },
  handler: async (ctx, { kind, cm }) => {
    const { user, household } = await requireHome(ctx, 'kitchen', 'fishing')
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

const sell = mutation({
  args: { fish: v.array(rules.caughtValidator) },
  handler: async (ctx, { fish }) => {
    const { user, household, name } = await requireHome(ctx, 'fishing')
    if (!isAtCounter(user.spot))
      throw new ConvexError('You are too far from the counter.')
    await requireOpen(ctx, household, 'pub')
    const { fishing = {}, wallet } = household
    const sale = rules.sellFrom(fishing.bucket ?? [], fish)
    if (!sale || !fish.length) throw new ConvexError('Your partner was faster.')
    const { left, pays } = sale
    await patchHousehold(ctx, household, {
      fishing: { ...fishing, bucket: left },
      wallet: wallet + pays,
    })
    const [{ kind }] = fish
    const what =
      fish.length > 1 || !rules.isCatch(kind)
        ? `${fish.length} fish`
        : `the ${rules.kindOf(kind).name.toLowerCase()}`
    await logEvent(
      ctx,
      household._id,
      `${name} sold ${what} to ${PUB.host} for €${pays}. It is on the menu tonight.`,
      { kind: 'fishing', by: user._id, money: pays },
    )
    return pays
  },
})

export const view = homeView(['fishing'], ({ fishing }) => ({
  book: fishing?.book ?? {},
  bucket: fishing?.bucket ?? [],
  tackle: fishing?.tackle ?? [],
  licences: fishing?.licences ?? [],
  tasks: fishing?.tasks ?? [],
}))

export const fishingApi = {
  land,
  check,
  takeTest,
  report,
  buy,
  serve,
  fillet,
  sell,
}
