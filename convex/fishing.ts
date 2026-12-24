import { ConvexError, v } from 'convex/values'
import { mutation } from './_generated/server'
import { remember } from './favourite'
import { requireHome } from './lib/access'
import { FULL_LEVEL, MAX_BOXES, needLevel } from './lib/catalog'
import * as rules from './lib/fishing'
import { homeView } from './lib/homeView'
import { logEvent, patchHousehold, scheduleNeedAlarm } from './lib/house'
import { requirePet } from './lib/pet'
import { jobDone } from './settle'

/** How far from the bank a browser may still think you are, in metres. */
const NEAR = 4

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
    keep: v.boolean(),
  },
  returns: v.null(),
  handler: async (ctx, { keep, ...cast }) => {
    const { user, household, name } = await requireHome(ctx)
    const { spot } = user
    const { fishing = {}, petName } = household
    const { stands } = rules.findWater(cast.water)
    const isThere =
      spot?.place === 'town' &&
      stands.some(({ x, z }) => Math.hypot(x - spot.x, z - spot.z) < NEAR)
    if (!isThere) throw new ConvexError('You are not at the water.')
    if (!rules.isBelievable(cast, fishing.last?.[user._id], Date.now()))
      throw new ConvexError('That one got away.')

    const caught = rules.biting({ ...cast, by: user._id })
    const { kind, cm } = caught
    const { name: fish, junk } = rules.kindOf(kind)
    const bucket = fishing.bucket ?? []
    const isKept = keep && !junk
    if (isKept && bucket.length >= rules.BUCKET)
      throw new ConvexError('The bucket is full.')
    const isBox = keep && kind === 'box' && household.boxes < MAX_BOXES
    const news = rules.newsOf(fishing.book, caught)
    await patchHousehold(ctx, household, {
      fishing: {
        ...fishing,
        book: rules.writtenDown(fishing.book, caught, user._id),
        bucket: isKept ? [...bucket, caught] : bucket,
        last: { ...fishing.last, [user._id]: cast.at },
      },
      ...(isBox && { boxes: household.boxes + 1 }),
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

    const verdict = rules.verdictOf(_id, kind)
    const page = fishing.book?.[kind]
    const isEaten = verdict !== 'refused'
    const food = isEaten
      ? {
          level: Math.min(100, level + rules.mealOf({ kind, cm }, verdict)),
          at: now,
        }
      : needs.food
    await patchHousehold(ctx, household, {
      fishing: {
        ...fishing,
        bucket: bucket.filter((_, at) => at !== index),
        ...(page && {
          book: { ...fishing.book, [kind]: { ...page, pet: verdict } },
        }),
      },
      needs: { ...needs, food },
      lastReaction: { kind: verdict, itemId: 'fish', at: now },
    })
    await remember(ctx, _id, user._id, verdict)
    if (isEaten) {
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
    return verdict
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
  }),
  of: ({ fishing }) => ({
    book: fishing?.book ?? {},
    bucket: fishing?.bucket ?? [],
  }),
})
