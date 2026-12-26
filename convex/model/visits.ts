import { getAuthUserId } from '@convex-dev/auth/server'
import { ConvexError, v } from 'convex/values'
import type { MutationCtx, QueryCtx } from '../_generated/server'
import { hasEaten } from './doner'
import { requireHome, requireResident } from '../lib/access'
import { windowOf } from '../lib/air'
import { HOLD_MS, heldAt, heldSpot } from '../lib/care'
import { MEAL_DOES, cookedName } from '../lib/cooking'
import { doingOf, doingOnceBack } from '../lib/doing'
import { msUntilHungry } from '../lib/doner'
import type { Resident } from '../lib/features'
import { mutation, query } from '../lib/functions'
import { homeView } from '../lib/homeView'
import { logEvent } from '../lib/house'
import { FOOD, eatenFrom, stockOf, withStock } from '../lib/kitchen'
import { petPlace, requirePet } from '../lib/pet'
import { findPetLook } from '../lib/petLooks'
import { heal } from '../lib/players'
import { residentsOf } from '../lib/residents'
import { leftWhenEaten } from '../lib/trash'
import * as rules from '../lib/visits'
import { endVisit, patchVisits, sendAllOut } from '../lib/visiting'
import { stepOf } from '../lib/coordinates'
import { lookOf, playerOf, userOf } from '../lib/users'
import { refresh } from './sleep'
import { addTrash } from './trash'
import {
  getHousehold,
  patchHousehold,
  readAlso,
  usersLivingIn,
} from '../lib/household'
import type { Household } from '../lib/household'

export const view = homeView(({ visits = {} }, userId) => {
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
})

const letIn = mutation({
  args: {},
  handler: async (ctx) => {
    const { user, household, name } = await requireHome(ctx, 'visits')
    if (user.spot?.place !== 'flat')
      throw new ConvexError('You are not at home.')
    const now = Date.now()
    const { knock, guests = [] } = household.visits ?? {}
    const theirs =
      knock &&
      rules.isWaiting(knock, now) &&
      (await getHousehold(ctx, knock.householdId, 'players', 'petAt'))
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

const sendOut = mutation({
  args: {},
  handler: async (ctx) => {
    const { household } = await requireHome(ctx, 'visits')
    await sendAllOut(ctx, household)
    return null
  },
})

const leave = mutation({
  args: {},
  handler: async (ctx) => {
    const { user, household } = await requireResident(ctx)
    await endVisit(ctx, user._id, household._id)
    return null
  },
})

const greet = mutation({
  args: heldSpot,
  handler: async (ctx, spot) => {
    const { user, household } = await requireHome(ctx, 'visits')
    const visit = household.visits?.out?.[user._id]
    const host =
      visit &&
      (await getHousehold(
        ctx,
        visit.householdId,
        'bath',
        'care',
        'visits',
        'petAt',
      ))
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
    await patchHousehold(ctx, host, 'care', ({ care = {} }) => ({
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

async function requireHungryGuest(ctx: MutationCtx) {
  const { user, household } = await requireHome(ctx, 'doner', 'visits')
  const visit = household.visits?.out?.[user._id]
  const host =
    visit && (await getHousehold(ctx, visit.householdId, 'kitchen', 'visits'))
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

async function hasEatenThere(
  ctx: MutationCtx,
  host: Household,
  who: Resident,
  { health, energy }: { health: number; energy: number },
  what: string,
) {
  if (health > 0) await heal(ctx, who.userId, health)
  await refresh(ctx, who, energy)
  await hasEaten(ctx, who.householdId, who.userId)
  await logEvent(ctx, host._id, `A guest ate ${what}.`, { kind: 'visit' })
}

const snack = mutation({
  args: { food: v.string() },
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

const dine = mutation({
  args: {},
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

async function flatOpenToCaller(ctx: QueryCtx, flat: number) {
  const userId = await getAuthUserId(ctx)
  const user = userId && (await userOf(ctx, userId))
  const mine =
    user && user.householdId
      ? await getHousehold(ctx, user.householdId, 'visits')
      : null
  if (!userId || mine?.building === undefined) return null
  if (mine.flat === flat) return { host: mine, mine, isGuest: false }
  const visit = mine.visits?.out?.[userId]
  const host =
    visit?.flat === flat
      ? await getHousehold(ctx, visit.householdId, 'visits')
      : null
  return host && rules.isGuest(host.visits, userId)
    ? { host, mine, isGuest: true }
    : null
}

const otherPeopleInside = async (
  ctx: QueryCtx,
  { host, mine }: { host: Household<'visits'>; mine: Household },
) => ({
  residents:
    host._id === mine._id
      ? []
      : (await usersLivingIn(ctx, host._id)).map(({ _id }) => _id),
  guests: (host.visits?.guests ?? []).filter(
    ({ householdId }) => householdId !== mine._id,
  ),
})

const people = query({
  args: { flat: v.number() },
  handler: async (ctx, { flat }) => {
    const inside = await flatOpenToCaller(ctx, flat)
    if (!inside) return null
    const { residents, guests } = await otherPeopleInside(ctx, inside)
    const host = await readAlso(ctx, inside.host, 'players')
    const hosts = await Promise.all(
      residents.map(async (userId, resident) => {
        const user = await playerOf(ctx, userId)
        if (!user) return []
        const { state, awayUntil } = doingOnceBack(user, host)
        if (state !== 'free' && state !== 'asleep') return []
        return [
          {
            userId,
            flat,
            resident,
            look: await lookOf(ctx, userId),
            isHost: true,
            awayUntil,
            inBed: state === 'asleep' || !user.online,
          },
        ]
      }),
    )
    const visitors = await Promise.all(
      guests.map(async ({ userId, householdId, flat }) => {
        const user = await playerOf(ctx, userId)
        const home = await getHousehold(ctx, householdId, 'residents')
        if (!user?.online || !home) return []
        return [
          {
            userId,
            flat,
            resident: Math.max(0, home.residents.indexOf(userId)),
            look: await lookOf(ctx, userId),
            isHost: false,
            awayUntil: 0,
            inBed: false,
          },
        ]
      }),
    )
    return [...hosts, ...visitors].flat()
  },
})

const steps = query({
  args: { flat: v.number() },
  handler: async (ctx, { flat }) => {
    const inside = await flatOpenToCaller(ctx, flat)
    if (!inside) return []
    const { residents, guests } = await otherPeopleInside(ctx, inside)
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

const room = query({
  args: { flat: v.number() },
  handler: async (ctx, { flat }) => {
    const inside = await flatOpenToCaller(ctx, flat)
    if (!inside?.isGuest) return null
    const host = await readAlso(
      ctx,
      inside.host,
      'air',
      'bath',
      'care',
      'floorBox',
      'kitchen',
      'needs',
      'petAt',
    )
    const { care, needs } = host
    const { stock, table, pan, meal, dirty, greasy } = host.kitchen ?? {}
    const petAt = petPlace(host)
    const wash = petAt.at === 'flat' ? host.bath?.now : undefined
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

export const visitsApi = {
  letIn,
  sendOut,
  leave,
  greet,
  snack,
  dine,
  people,
  steps,
  room,
}
