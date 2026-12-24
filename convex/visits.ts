import { getAuthUserId } from '@convex-dev/auth/server'
import { ConvexError, v } from 'convex/values'
import type { Doc } from './_generated/dataModel'
import type { MutationCtx, QueryCtx } from './_generated/server'
import { query } from './_generated/server'
import { hasEaten } from './doner'
import { requireHome, requireResident } from './lib/access'
import { windowIs, windowOf } from './lib/air'
import { boxValidator } from './lib/box'
import {
  HOLD_MS,
  feelingValidator,
  heldAt,
  heldSpot,
  heldValidator,
} from './lib/care'
import {
  MEAL_DOES,
  cookedName,
  mealValidator,
  panValidator,
} from './lib/cooking'
import { doingOf } from './lib/doing'
import { msUntilHungry } from './lib/doner'
import type { Resident } from './lib/features'
import { mutation } from './lib/functions'
import { homeView } from './lib/homeView'
import { logEvent, patchHousehold } from './lib/house'
import { FOOD, eatenFrom, stockOf, withStock } from './lib/kitchen'
import { blobLook, lookValidator } from './lib/look'
import { petPlace, requirePet, washOf } from './lib/pet'
import { findPetLook } from './lib/petLooks'
import { heal } from './lib/players'
import { residentsOf } from './lib/residents'
import { leftWhenEaten } from './lib/trash'
import * as rules from './lib/visits'
import { endVisit, patchVisits, sendAllOut } from './lib/visiting'
import { stepOf } from './lib/whereabouts'
import { goingValidator, needValidator, spotValidator } from './schema'
import { refresh } from './sleep'
import { addTrash } from './trash'

/** Who is at your door, who is in, and whom you are visiting yourself. */
export const view = homeView({
  returns: v.object({
    knock: v.union(v.null(), v.object({ flat: v.number(), at: v.number() })),
    guests: v.array(v.object({ userId: v.id('users'), flat: v.number() })),
    rang: v.union(v.null(), v.object({ flat: v.number(), at: v.number() })),
    mine: v.union(v.null(), v.object({ flat: v.number(), at: v.number() })),
    /** The flat your partner is visiting. */
    partnerIn: v.union(v.null(), v.number()),
  }),
  of: ({ visits = {} }, userId) => {
    const { knock, guests = [], rang, out = {} } = visits
    const mine = out[userId]
    const [, theirs] = Object.entries(out).find(([id]) => id !== userId) ?? []
    return {
      knock: knock ? { flat: knock.flat, at: knock.at } : null,
      guests: guests.map(({ userId, flat }) => ({ userId, flat })),
      rang: rang ?? null,
      mine: mine ? { flat: mine.flat, at: mine.at } : null,
      partnerIn: theirs?.flat ?? null,
    }
  },
})

/** Opens the door to whoever rang and still stands there, one or both of them. */
export const letIn = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household, name } = await requireHome(ctx)
    if (user.spot?.place !== 'flat')
      throw new ConvexError('You are not at home.')
    const now = Date.now()
    const { knock, guests = [] } = household.visits ?? {}
    const theirs =
      knock &&
      rules.isWaiting(knock, now) &&
      (await ctx.db.get('households', knock.householdId))
    const { flat } = household
    if (!theirs || flat === undefined || theirs.building !== household.building)
      throw new ConvexError('They have gone.')
    const petAt = petPlace(theirs)
    const waiting = (await residentsOf(ctx, theirs._id)).filter(
      (one) =>
        one.online &&
        doingOf(one, theirs, now).state === 'free' &&
        rules.isAtDoor(one.spot, flat) &&
        !(petAt.at === 'out' && petAt.userId === one._id),
    )
    if (!waiting.length) throw new ConvexError('They have gone.')
    const others = guests.filter(({ userId }) =>
      waiting.every(({ _id }) => _id !== userId),
    )
    if (others.length + waiting.length > rules.MAX_GUESTS)
      throw new ConvexError('Your flat is full.')
    for (const { _id } of waiting) await endVisit(ctx, _id, theirs._id)
    await patchVisits(ctx, household._id, () => ({
      knock: undefined,
      guests: [
        ...others,
        ...waiting.map(({ _id }) => ({
          userId: _id,
          householdId: theirs._id,
          flat: theirs.flat!,
        })),
      ],
    }))
    await patchVisits(ctx, theirs._id, ({ out }) => ({
      rang: undefined,
      out: {
        ...out,
        ...Object.fromEntries(
          waiting.map(({ _id }) => [
            _id,
            { householdId: household._id, flat, at: now },
          ]),
        ),
      },
    }))
    await logEvent(
      ctx,
      household._id,
      `${name} let the neighbours in. ${household.petName} was not asked.`,
      { kind: 'visit', by: user._id },
    )
    return null
  },
})

/** Says goodbye to all guests. */
export const sendOut = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { household } = await requireHome(ctx)
    await sendAllOut(ctx, household)
    return null
  },
})

/** A guest leaves. Also after a reload, or when a shift or a cell calls. */
export const leave = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household } = await requireResident(ctx)
    await endVisit(ctx, user._id, household._id)
    return null
  },
})

/**
 * A guest strokes the pet. It holds still and shows what it thinks of that, on
 * every screen, but it does not love anybody more or less for it: whose lap it
 * picks is between the two who live there.
 */
export const greet = mutation({
  args: heldSpot,
  returns: v.union(v.null(), feelingValidator),
  handler: async (ctx, spot) => {
    const { user, household } = await requireHome(ctx)
    const visit = household.visits?.out?.[user._id]
    const host = visit && (await ctx.db.get('households', visit.householdId))
    if (!host || !rules.isGuest(host.visits, user._id))
      throw new ConvexError('You are not visiting anybody.')
    requirePet(host)
    const now = Date.now()
    const { crossUntil = 0, stroke, held } = host.care ?? {}
    if (crossUntil > now)
      throw new ConvexError(`${host.petName} wants to be left alone.`)
    if (now - (stroke?.at ?? 0) < rules.PET_GREETS_AGAIN_MS) return null
    const feels = rules.petGreetsStranger(host.species, Math.random)
    const there = held && held.until > now ? held : heldAt(spot)
    await patchHousehold(ctx, host, ({ care = {} }) => ({
      care: {
        ...care,
        stroke: { by: user._id, feels, at: now },
        ...(petPlace(host).at === 'flat' && {
          held: { ...there, until: now + HOLD_MS },
        }),
      },
    }))
    return feels
  },
})

/** A guest who stands in the flat of the neighbours who let them in, and is hungry. */
async function requireHungryGuest(ctx: MutationCtx) {
  const { user, household } = await requireHome(ctx)
  const visit = household.visits?.out?.[user._id]
  const host = visit && (await ctx.db.get('households', visit.householdId))
  if (
    !host ||
    !rules.isGuest(host.visits, user._id) ||
    user.spot?.place !== 'visit'
  )
    throw new ConvexError('You are not visiting anybody.')
  if (msUntilHungry(household.doner?.players?.[user._id]?.ate, Date.now()) > 0)
    throw new ConvexError('You are still full.')
  return { host, who: { userId: user._id, householdId: household._id } }
}

/** What it does is for the guest, and the food comes from the hosts. */
async function hasEatenThere(
  ctx: MutationCtx,
  host: Doc<'households'>,
  who: Resident,
  { health, energy }: { health: number; energy: number },
  what: string,
) {
  if (health > 0) await heal(ctx, who.userId, health)
  await refresh(ctx, who, energy)
  await hasEaten(ctx, who.householdId, who.userId)
  await logEvent(ctx, host._id, `A guest ate ${what}.`, { kind: 'visit' })
}

/** Something out of the fridge or the cupboard of the hosts. */
export const snack = mutation({
  args: { food: v.string() },
  returns: v.null(),
  handler: async (ctx, { food }) => {
    if (!rules.isSnack(food)) throw new ConvexError('Not without cooking it.')
    const { host, who } = await requireHungryGuest(ctx)
    const { kitchen = {} } = host
    if (stockOf(kitchen, food) < 1) throw new ConvexError('That is all gone.')
    const left = withStock(kitchen, food, -1)
    await patchHousehold(ctx, host, { kitchen: left })
    await addTrash(ctx, host._id, ...leftWhenEaten(left, [food]))
    const what = `some of your ${FOOD[food].name.toLowerCase()}`
    await hasEatenThere(ctx, host, who, rules.SNACKS[food], what)
    return null
  },
})

/** One of the portions that the hosts have put on the table. */
export const dine = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { host, who } = await requireHungryGuest(ctx)
    const { kitchen = {} } = host
    const { meal } = kitchen
    const place = [0, 1].find((one) => !meal?.eaten?.includes(one))
    if (!meal?.served || place === undefined)
      throw new ConvexError('There is nothing on the table.')
    await patchHousehold(ctx, host, { kitchen: eatenFrom(kitchen, place) })
    const what = `a portion of your ${cookedName(meal.dish)}`
    await hasEatenThere(ctx, host, who, MEAL_DOES[meal.how], what)
    return null
  },
})

/**
 * A flat in the caller's building, if they live there or were let in. Nobody
 * else gets to know anything about what is inside.
 */
async function flatOpenToCaller(ctx: QueryCtx, flat: number) {
  const userId = await getAuthUserId(ctx)
  const user = userId && (await ctx.db.get('users', userId))
  const mine =
    user && user.householdId
      ? await ctx.db.get('households', user.householdId)
      : null
  if (!userId || mine?.building === undefined) return null
  if (mine.flat === flat) return { host: mine, mine, isGuest: false }
  const visit = mine.visits?.out?.[userId]
  const host =
    visit?.flat === flat
      ? await ctx.db.get('households', visit.householdId)
      : null
  return host && rules.isGuest(host.visits, userId)
    ? { host, mine, isGuest: true }
    : null
}

/** Everybody who may be inside, but for the caller and who they live with. */
const otherPeopleInside = ({
  host,
  mine,
}: {
  host: Doc<'households'>
  mine: Doc<'households'>
}) => ({
  residents: host._id === mine._id ? [] : (host.residents ?? []),
  guests: (host.visits?.guests ?? []).filter(
    ({ householdId }) => householdId !== mine._id,
  ),
})

/**
 * Who else is in the flat. Never their names, as in `neighbours.people`. Reads
 * nothing that changes with every step, which is left to `steps`.
 */
export const people = query({
  args: { flat: v.number() },
  returns: v.union(
    v.null(),
    v.array(
      v.object({
        userId: v.id('users'),
        flat: v.number(),
        /** Which of the two in that flat. */
        resident: v.number(),
        look: v.union(v.null(), lookValidator),
        /** They live here. */
        isHost: v.boolean(),
        /** Asleep or away. */
        inBed: v.boolean(),
      }),
    ),
  ),
  handler: async (ctx, { flat }) => {
    const inside = await flatOpenToCaller(ctx, flat)
    if (!inside) return null
    const { residents, guests } = otherPeopleInside(inside)
    const now = Date.now()
    const hosts = await Promise.all(
      residents.map(async (userId, resident) => {
        const user = await ctx.db.get('users', userId)
        if (!user) return []
        const { state } = doingOf(user, inside.host, now)
        if (state !== 'free' && state !== 'asleep') return []
        return [
          {
            userId,
            flat,
            resident,
            look: blobLook(user.look),
            isHost: true,
            inBed: state === 'asleep' || !user.online,
          },
        ]
      }),
    )
    const visitors = await Promise.all(
      guests.map(async ({ userId, householdId, flat }) => {
        const user = await ctx.db.get('users', userId)
        const home = await ctx.db.get('households', householdId)
        if (!user?.online || !home) return []
        return [
          {
            userId,
            flat,
            resident: Math.max(0, home.residents?.indexOf(userId) ?? 0),
            look: blobLook(user.look),
            isHost: false,
            inBed: false,
          },
        ]
      }),
    )
    return [...hosts, ...visitors].flat()
  },
})

/** Where they are, for as long as that is in this flat. */
export const steps = query({
  args: { flat: v.number() },
  returns: v.array(
    v.object({
      userId: v.id('users'),
      spot: spotValidator,
      going: v.union(v.null(), goingValidator),
    }),
  ),
  handler: async (ctx, { flat }) => {
    const inside = await flatOpenToCaller(ctx, flat)
    if (!inside) return []
    const { residents, guests } = otherPeopleInside(inside)
    const found = await Promise.all(
      [
        ...residents.map((userId) => ({ userId, place: 'flat' })),
        ...guests.map(({ userId }) => ({ userId, place: 'visit' })),
      ].map(async ({ userId, place }) => {
        const step = await stepOf(ctx, userId)
        return step?.spot.place === place ? [{ userId, ...step }] : []
      }),
    )
    return found.flat()
  },
})

/**
 * What a guest sees of the flat itself, with the food they may help themselves
 * to. No money, no diary, and not what the pet likes.
 */
export const room = query({
  args: { flat: v.number() },
  returns: v.union(
    v.null(),
    v.object({
      boxes: v.number(),
      floorBox: v.union(v.null(), boxValidator),
      window: windowIs,
      chairAside: v.boolean(),
      kitchen: v.object({
        stock: v.optional(v.record(v.string(), v.number())),
        table: v.optional(v.array(v.string())),
        pan: v.optional(panValidator),
        meal: v.optional(mealValidator),
        dirty: v.optional(v.boolean()),
        greasy: v.optional(v.boolean()),
      }),
      pet: v.object({
        name: v.string(),
        look: v.string(),
        /** False while it is out, lost or with grandma. */
        isHere: v.boolean(),
        /** Until when it is in the tub, if it is. */
        bathUntil: v.union(v.null(), v.number()),
        lapOf: v.union(v.null(), v.id('users')),
        held: v.union(v.null(), heldValidator),
        crossUntil: v.union(v.null(), v.number()),
        stroke: v.union(
          v.null(),
          v.object({ feels: feelingValidator, at: v.number() }),
        ),
        /** Food and fun, which show in what it does. */
        needs: v.object({ food: needValidator, fun: needValidator }),
      }),
    }),
  ),
  handler: async (ctx, { flat }) => {
    const inside = await flatOpenToCaller(ctx, flat)
    if (!inside?.isGuest) return null
    const { host } = inside
    const { care, needs } = host
    const { stock, table, pan, meal, dirty, greasy } = host.kitchen ?? {}
    const petAt = petPlace(host)
    const wash = washOf(host, Date.now())
    return {
      boxes: host.boxes,
      floorBox: host.floorBox ?? null,
      window: windowOf(host.air ?? {}),
      chairAside: host.air?.aside ?? false,
      kitchen: { stock, table, pan, meal, dirty, greasy },
      pet: {
        name: host.petName,
        look: findPetLook(host.look).id,
        isHere: petAt.at === 'flat' || petAt.at === 'lap',
        bathUntil: wash && !wash.out ? wash.until : null,
        lapOf: petAt.at === 'lap' ? petAt.userId : null,
        held: care?.held ?? null,
        crossUntil: care?.crossUntil ?? null,
        stroke: care?.stroke
          ? { feels: care.stroke.feels, at: care.stroke.at }
          : null,
        needs,
      },
    }
  },
})
