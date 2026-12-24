import { ConvexError, v } from 'convex/values'
import type { Doc, Id } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import { requireHome, requireHousehold } from './lib/access'
import {
  ARMS_LENGTH,
  CALM,
  GIFTS,
  SORRIES,
  angerNow,
  armsOpen,
  eased,
  grudgeValidator,
  giftValidator,
  hugStands,
  moodValidator,
  relieved,
  sceneValidator,
  sorryValidator,
  withGrudge,
} from './lib/anger'
import type { GrudgeKind, Mood, Scene } from './lib/anger'
import { affectionAfter } from './lib/care'
import { doingOf } from './lib/doing'
import type { Hooks } from './lib/features'
import { mutation } from './lib/functions'
import { logEvent, patchHousehold } from './lib/house'
import { petPlace, requirePet } from './lib/pet'
import {
  FOND,
  petAngerNow,
  petMoodValidator,
  ventedAt,
  withPetMood,
} from './lib/petAnger'
import type { PetMood } from './lib/petAnger'
import { residentsOf } from './lib/residents'
import { leaveUpsetPetAlone } from './care'
import { rememberDeed } from './favourite'
import { wakeUp } from './sleep'
import { addTrash } from './trash'
import { homeQuery, homeView } from './lib/homeView'

/** What shouting at it does to its affection. */
const AFFECTION_FOR_SCOLDING = -3

type Anger = NonNullable<Doc<'households'>['anger']>

export const hooks: Hooks<'anger'> = {
  // An argument needs both of them, so it ends when one moves out. The flowers
  // stay, and so do whatever the other one bought and their anger at the pet.
  movingOut: async (ctx, { userId, householdId }) => {
    const { anger } = (await ctx.db.get('households', householdId))!
    if (!anger) return undefined
    const { [userId]: _, ...gifts } = anger.gifts ?? {}
    const { [userId]: _mood, ...petMoods } = anger.petMoods ?? {}
    await ctx.db.patch('households', householdId, {
      anger: { gifts, petMoods, vaseAt: anger.vaseAt },
    })
    return undefined
  },
}

/** Reads the flat again, because one mutation may change it more than once. */
async function patchAnger(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  change: (anger: Anger) => Partial<Anger>,
) {
  const { anger = {} } = (await ctx.db.get('households', householdId))!
  await ctx.db.patch('households', householdId, {
    anger: { ...anger, ...change(anger) },
  })
}

const patchMood = (
  ctx: MutationCtx,
  householdId: Id<'households'>,
  userId: Id<'users'>,
  change: (mood: Mood) => Mood,
) =>
  patchAnger(ctx, householdId, ({ moods }) => ({
    moods: { ...moods, [userId]: change(moods?.[userId] ?? CALM) },
  }))

/** The pet did something to them, or for them. Any feature can call it. */
export async function feelAboutPet(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  userId: Id<'users'>,
  change: (mood: PetMood) => PetMood,
): Promise<void> {
  const before = (await ctx.db.get('households', householdId))?.anger?.petMoods
  const petMoods = withPetMood(before, userId, change)
  if (petMoods !== before)
    await patchAnger(ctx, householdId, () => ({ petMoods }))
}

type SceneInput = Scene extends infer One
  ? One extends Scene
    ? Omit<One, 'id' | 'at'>
    : never
  : never
const play = (
  ctx: MutationCtx,
  householdId: Id<'households'>,
  scene: SceneInput,
) =>
  patchAnger(ctx, householdId, () => ({
    scene: { ...scene, id: crypto.randomUUID(), at: Date.now() } as Scene,
  }))

async function partnerOf(
  ctx: MutationCtx,
  household: Doc<'households'>,
  userId: Id<'users'>,
) {
  const residents = await residentsOf(ctx, household._id)
  return residents.find(({ _id }) => _id !== userId) ?? null
}

async function requirePartner(
  ctx: MutationCtx,
  household: Doc<'households'>,
  userId: Id<'users'>,
) {
  const partner = await partnerOf(ctx, household, userId)
  if (!partner) throw new ConvexError('You live alone. Be angry at the pet.')
  return partner
}

/** The partner, close enough to touch and able to notice. */
async function requireNearby(
  ctx: MutationCtx,
  household: Doc<'households'>,
  user: Doc<'users'>,
) {
  const partner = await requirePartner(ctx, household, user._id)
  const theirName = partner.name ?? 'Your partner'
  const { state } = doingOf(partner, household, Date.now())
  const [here, there] = [user.spot, partner.spot]
  if (
    !partner.online ||
    state !== 'free' ||
    !here ||
    !there ||
    here.place !== there.place
  )
    throw new ConvexError(`${theirName} is not here.`)
  if (Math.hypot(here.x - there.x, here.z - there.z) > ARMS_LENGTH)
    throw new ConvexError(`${theirName} is too far away.`)
  return { partner, theirName, here, there }
}

/**
 * Something a player did that their partner will hold against them. Any feature
 * can call it. Does nothing for someone who lives alone.
 */
export async function annoyPartner(
  ctx: MutationCtx,
  userId: Id<'users'>,
  { kind, itemId }: { kind: GrudgeKind; itemId?: string },
): Promise<void> {
  const user = await ctx.db.get('users', userId)
  const household =
    user?.householdId && (await ctx.db.get('households', user.householdId))
  const partner = household && (await partnerOf(ctx, household, userId))
  if (!partner) return
  await patchMood(ctx, household._id, partner._id, (mood) =>
    withGrudge(mood, {
      id: crypto.randomUUID(),
      kind,
      at: Date.now(),
      ...(itemId && { itemId }),
    }),
  )
}

/** Takes a little off both of them. Any feature can call it, and says how often. */
export const easeAngerOfBoth = (
  ctx: MutationCtx,
  householdId: Id<'households'>,
  by: number,
): Promise<void> =>
  patchAnger(ctx, householdId, ({ moods }) => {
    const now = Date.now()
    return {
      moods:
        moods &&
        Object.fromEntries(
          Object.entries(moods).map(([id, mood]) => [
            id,
            angerNow(mood, now) > 0 ? eased(mood, by, now) : mood,
          ]),
        ),
    }
  })

/**
 * Who is angry at whom. Never reads `users`, like players.current. Of what the
 * partner holds against you, you only hear the last thing.
 */
export const view = homeView({
  returns: v.object({
    mine: moodValidator,
    theirs: moodValidator.omit('grudges'),
    theirGrudge: v.union(v.null(), grudgeValidator),
    scene: v.union(v.null(), sceneValidator),
    pillow: v.union(v.null(), v.object({ x: v.number(), z: v.number() })),
    gift: v.union(v.null(), giftValidator),
    theirGift: v.union(v.null(), giftValidator),
    flowers: v.boolean(),
    /** How angry you both are at the pet, and what it did to you. */
    atPet: petMoodValidator,
    theirsAtPet: petMoodValidator.omit('grudges'),
  }),
  of: (home, userId) => {
    const { moods, petMoods, scene, pillow, gifts, vaseAt } = home.anger ?? {}
    const partnerId = home.residents.find((id) => id !== userId)
    const { grudges, ...theirs } = (partnerId && moods?.[partnerId]) || CALM
    const { grudges: _, ...theirsAtPet } =
      (partnerId && petMoods?.[partnerId]) || FOND
    return {
      mine: moods?.[userId] ?? CALM,
      theirs,
      theirGrudge: grudges.at(-1) ?? null,
      scene: scene ?? null,
      pillow: pillow ?? null,
      gift: gifts?.[userId] ?? null,
      theirGift: (partnerId && gifts?.[partnerId]) || null,
      flowers: vaseAt !== undefined,
      atPet: petMoods?.[userId] ?? FOND,
      theirsAtPet,
    }
  },
})
export const current = homeQuery(view)

/** For when they did nothing wrong. That they can remember. */
export const getAngry = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household } = await requireHome(ctx)
    await requirePartner(ctx, household, user._id)
    const mood = household.anger?.moods?.[user._id] ?? CALM
    const now = Date.now()
    if (angerNow(mood, now) > 0) throw new ConvexError('You are angry already.')
    await patchMood(ctx, household._id, user._id, (before) =>
      withGrudge(before, { id: crypto.randomUUID(), kind: 'nothing', at: now }),
    )
    return null
  },
})

/** Lets it out. Only for the angry, and it helps a bit. */
async function actOut(ctx: MutationCtx) {
  const { user, household, name } = await requireHome(ctx)
  const partner = await requirePartner(ctx, household, user._id)
  const now = Date.now()
  if (angerNow(household.anger?.moods?.[user._id] ?? CALM, now) <= 0)
    throw new ConvexError('You are not even angry.')
  await patchMood(ctx, household._id, user._id, (mood) => relieved(mood, now))
  return { user, household, name, partner }
}

export const sulk = mutation({
  args: { how: v.union(v.literal('sulk'), v.literal('sofa')) },
  returns: v.null(),
  handler: async (ctx, { how }) => {
    const { user, household, name } = await actOut(ctx)
    await play(ctx, household._id, { kind: how, by: user._id })
    if (how === 'sofa')
      await logEvent(ctx, household._id, `${name} sleeps on the sofa.`, {
        kind: 'anger',
        by: user._id,
      })
    return null
  },
})

/**
 * Lets out the anger at the pet. Telling it off costs you some of its love,
 * and it wants to be alone afterwards. Crossed arms it does not even notice.
 */
export const actOutAtPet = mutation({
  args: { how: v.union(v.literal('scold'), v.literal('sulk')) },
  returns: v.null(),
  handler: async (ctx, { how }) => {
    const { user, household, name } = await requireHome(ctx)
    const now = Date.now()
    const { petName, anger, favourite } = household
    if (petAngerNow(anger?.petMoods?.[user._id] ?? FOND, now) <= 0)
      throw new ConvexError(`You are not even angry at ${petName}.`)
    if (how === 'scold') {
      requirePet(household)
      if (user.spot?.place !== 'flat')
        throw new ConvexError(`${petName} cannot hear you from here.`)
      if (petPlace(household).at === 'lap')
        throw new ConvexError(
          `Nobody shouts at a ${household.species} on a lap.`,
        )
      if ((favourite?.pickingUntil ?? 0) > now)
        throw new ConvexError(`${petName} is making up its mind. Be nice.`)
    }
    await feelAboutPet(ctx, household._id, user._id, (mood) =>
      ventedAt(mood, now),
    )
    if (how === 'sulk') return null
    await patchHousehold(ctx, household, ({ care }) => ({
      care: {
        ...care,
        affection: affectionAfter(care?.affection, AFFECTION_FOR_SCOLDING, now),
      },
    }))
    await leaveUpsetPetAlone(ctx, household)
    await rememberDeed(ctx, household._id, user._id, 'scolded')
    await play(ctx, household._id, { kind: 'scold', by: user._id })
    await logEvent(
      ctx,
      household._id,
      `${name} told ${petName} off. ${petName} washed a paw.`,
      { kind: 'anger', by: user._id },
    )
    return null
  },
})

/** What someone is doing when a noise in the flat reaches them, or null. */
function notices(
  player: Doc<'users'>,
  household: Doc<'households'>,
  places: ReadonlyArray<string>,
) {
  const { state } = doingOf(player, household, Date.now())
  return player.online &&
    (state === 'free' || state === 'asleep') &&
    player.spot &&
    places.includes(player.spot.place)
    ? state
    : null
}

export const slamDoor = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household, name, partner } = await actOut(ctx)
    await play(ctx, household._id, { kind: 'slam', by: user._id })
    const heard = notices(partner, household, ['flat', 'stairs'])
    const slept = heard === 'asleep'
    if (slept)
      await wakeUp(ctx, { userId: partner._id, householdId: household._id })
    if (heard)
      await annoyPartner(ctx, user._id, { kind: slept ? 'woke' : 'slam' })
    await logEvent(
      ctx,
      household._id,
      slept
        ? `${name} slammed the door. ${partner.name ?? 'Someone'} is awake now.`
        : `${name} slammed the door. The whole building knows.`,
      { kind: 'anger', by: user._id },
    )
    return null
  },
})

const ROOM = { x: 6.6, z: 4.6 }
const inRoom = ({ x, z }: { x: number; z: number }) => {
  if (!Number.isFinite(x) || !Number.isFinite(z))
    throw new ConvexError('Pillows do not fly like that.')
  return {
    x: Math.min(ROOM.x, Math.max(-ROOM.x, x)),
    z: Math.min(ROOM.z, Math.max(-ROOM.z, z)),
  }
}

/** It lands on the floor beside them. Nobody is ever hit. */
export const throwPillow = mutation({
  args: {
    from: v.object({ x: v.number(), z: v.number() }),
    to: v.object({ x: v.number(), z: v.number() }),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { user, household, name, partner } = await actOut(ctx)
    if (household.anger?.pillow)
      throw new ConvexError('The pillow is still on the floor.')
    const [from, to] = [inRoom(args.from), inRoom(args.to)]
    await play(ctx, household._id, { kind: 'pillow', by: user._id, from, to })
    await patchAnger(ctx, household._id, () => ({ pillow: to }))
    if (notices(partner, household, ['flat']))
      await annoyPartner(ctx, user._id, { kind: 'pillow' })
    await logEvent(ctx, household._id, `${name} threw a pillow. It missed.`, {
      kind: 'anger',
      by: user._id,
    })
    return null
  },
})

export const pickUpPillow = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { household } = await requireHome(ctx)
    await patchAnger(ctx, household._id, () => ({ pillow: undefined }))
    return null
  },
})

/** Starts or ends the silent treatment. */
export const setSilent = mutation({
  args: { silent: v.boolean() },
  returns: v.null(),
  handler: async (ctx, { silent }) => {
    if (!silent) {
      const { user, household } = await requireHousehold(ctx)
      await patchMood(ctx, household._id, user._id, (mood) => ({
        ...mood,
        silent: undefined,
      }))
      return null
    }
    const { user, household } = await actOut(ctx)
    await patchMood(ctx, household._id, user._id, (mood) => ({
      ...mood,
      silent: true,
    }))
    await play(ctx, household._id, { kind: 'silent', by: user._id })
    return null
  },
})

/** Puts on a play about what they did, and lets them watch it too. */
export const show = mutation({
  args: { grudgeId: v.string() },
  returns: v.null(),
  handler: async (ctx, { grudgeId }) => {
    const { user, household } = await requireHousehold(ctx)
    const mood = household.anger?.moods?.[user._id] ?? CALM
    const grudge = mood.grudges.find(({ id }) => id === grudgeId)
    if (!grudge) throw new ConvexError('You are over that already.')
    await play(ctx, household._id, { kind: 'show', by: user._id, grudge })
    return null
  },
})

/** Opens your arms, or steps into open ones. */
export const hug = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household, name } = await requireHome(ctx)
    const { partner, theirName, here, there } = await requireNearby(
      ctx,
      household,
      user,
    )
    const now = Date.now()
    const offer = household.anger?.arms
    const open = armsOpen(
      offer?.by === partner._id ? offer : undefined,
      there.gesture?.id,
      now,
    )
    // Whoever wants a hug has started talking again.
    await patchMood(ctx, household._id, user._id, (mood) => ({
      ...mood,
      silent: undefined,
    }))
    if (!open) {
      await patchAnger(ctx, household._id, () => ({
        arms: { by: user._id, at: now },
      }))
      await play(ctx, household._id, { kind: 'arms', by: user._id })
      return null
    }
    const wereAngry = [user._id, partner._id].some(
      (id) => angerNow(household.anger?.moods?.[id] ?? CALM, now) > 0,
    )
    const stands = hugStands(
      { x: there.x, z: there.z },
      { x: here.x, z: here.z },
    )
    await patchAnger(ctx, household._id, () => ({
      moods: undefined,
      arms: undefined,
    }))
    await play(ctx, household._id, {
      kind: 'hug',
      by: user._id,
      stands: { [partner._id]: stands.offers, [user._id]: stands.comes },
    })
    if (wereAngry)
      await logEvent(
        ctx,
        household._id,
        `${name} and ${theirName} made up. ${household.petName} never took sides.`,
        { kind: 'anger', by: user._id },
      )
    return null
  },
})

/** Waits on the partner's phone until they answer, even while they are away. */
export const saySorry = mutation({
  args: { sorry: sorryValidator },
  returns: v.null(),
  handler: async (ctx, { sorry }) => {
    const { user, household } = await requireHousehold(ctx)
    const partner = await requirePartner(ctx, household, user._id)
    const now = Date.now()
    const theirs = household.anger?.moods?.[partner._id] ?? CALM
    if (angerNow(theirs, now) <= 0)
      throw new ConvexError('Nobody is angry at you.')
    if (theirs.sorry) throw new ConvexError('Give them time to answer.')
    await patchMood(ctx, household._id, partner._id, (mood) => ({
      ...eased(mood, -SORRIES[sorry].adds, now),
      sorry,
    }))
    await play(ctx, household._id, { kind: 'sorry', by: user._id })
    return null
  },
})

export const answerSorry = mutation({
  args: { forgive: v.boolean() },
  returns: v.null(),
  handler: async (ctx, { forgive }) => {
    const { user, household, name } = await requireHousehold(ctx)
    const partner = await requirePartner(ctx, household, user._id)
    const mood = household.anger?.moods?.[user._id] ?? CALM
    // It cooled down on its own, or a hug came first.
    if (!mood.sorry) return null
    await patchMood(ctx, household._id, user._id, (before) =>
      forgive ? { ...CALM, at: Date.now() } : { ...before, sorry: undefined },
    )
    await play(ctx, household._id, {
      kind: forgive ? 'forgiven' : 'refused',
      by: user._id,
    })
    if (forgive)
      await logEvent(
        ctx,
        household._id,
        `${name} forgave ${partner.name ?? 'someone'}.`,
        { kind: 'anger', by: user._id },
      )
    return null
  },
})

/** Paid from the shared wallet, as they will surely point out. */
export const buyGift = mutation({
  args: { gift: giftValidator },
  returns: v.null(),
  handler: async (ctx, { gift }) => {
    const { user, household, name } = await requireHome(ctx)
    await requirePartner(ctx, household, user._id)
    if (household.anger?.gifts?.[user._id])
      throw new ConvexError('Give them the first one first.')
    const { price } = GIFTS[gift]
    if (household.wallet < price)
      throw new ConvexError(`You are €${price - household.wallet} short.`)
    await patchHousehold(ctx, household, { wallet: household.wallet - price })
    await patchAnger(ctx, household._id, ({ gifts }) => ({
      gifts: { ...gifts, [user._id]: gift },
    }))
    await logEvent(ctx, household._id, `${name} bought ${gift}. Suspicious.`, {
      kind: 'anger',
      by: user._id,
      money: -price,
    })
    return null
  },
})

export const giveGift = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household, name } = await requireHome(ctx)
    const gift = household.anger?.gifts?.[user._id]
    if (!gift) throw new ConvexError('You have nothing to give.')
    const { partner, theirName } = await requireNearby(ctx, household, user)
    const now = Date.now()
    await patchAnger(ctx, household._id, ({ gifts = {}, vaseAt }) => {
      const { [user._id]: _, ...left } = gifts
      return { gifts: left, vaseAt: gift === 'flowers' ? now : vaseAt }
    })
    await patchMood(ctx, household._id, partner._id, (mood) =>
      eased(mood, GIFTS[gift].helps, now),
    )
    // In the vase, new flowers take the place of the old ones.
    if (gift === 'chocolates') await addTrash(ctx, household._id, 'chocolates')
    else if (household.anger?.vaseAt !== undefined)
      await addTrash(ctx, household._id, 'bouquet')
    await play(ctx, household._id, { kind: 'gift', by: user._id, gift })
    await logEvent(ctx, household._id, `${name} gave ${theirName} ${gift}.`, {
      kind: 'anger',
      by: user._id,
    })
    return null
  },
})
