import { ConvexError, v } from 'convex/values'
import { internal } from './_generated/api'
import type { Doc, Id } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import { requireHome, requireHousehold } from './lib/access'
import { MAX_PLAYERS } from './lib/catalog'
import { doingOf } from './lib/doing'
import type { Hooks } from './lib/features'
import { internalMutation, mutation } from './lib/functions'
import { logEvent, patchHousehold } from './lib/house'
import { offend } from './lib/players'
import { usersIn } from './lib/residents'
import { withFlatsNames } from './lib/people'
import { findTownsperson } from './lib/townspeople'
import {
  APOLOGY_PRICE,
  STOLEN_BIKE_RETURNS_MS,
  BIKE_PRICE,
  PARCEL_CONTENTS,
  PRESENT_BEFORE_END_MS,
  LEAK_BILL,
  LOCK_LASTS,
  LOCK_PRICE,
  NOTE_FINE,
  PLUMBER_PRICE,
  beginTrouble,
  beginAboutMusic,
  bikeRoute,
  canMop,
  finderReward,
  isDry,
  isFound,
  isInTown,
  isTheftSeen,
  knownPlaces,
  nextKind,
  pickOne,
  parcelTip,
  payable,
  scamOutcome,
  troubleValidator,
  caretakersVerdict,
} from './lib/trouble'
import type { StolenBike, Trouble, TroubleKind } from './lib/trouble'
import { homeQuery, homeView } from './lib/homeView'

type Home = NonNullable<Doc<'households'>['trouble']>

const nameOf = (owner: string) => findTownsperson(owner)?.name ?? 'someone'

/** Changes this feature's part of a flat, working from what is stored now. */
async function patchTrouble(
  ctx: MutationCtx,
  household: Pick<Doc<'households'>, '_id'>,
  change: Partial<Home>,
) {
  await patchHousehold(ctx, household, ({ trouble }) => ({
    trouble: { ...trouble, ...change },
  }))
}

/** Tells both players, writes it in the diary and moves the money. */
async function tell(
  ctx: MutationCtx,
  { _id }: Pick<Doc<'households'>, '_id'>,
  {
    text,
    diary = text,
    kind = 'trouble',
    money = 0,
    by,
    change = {},
  }: {
    text: string
    diary?: string
    kind?: 'trouble' | 'repair'
    /** Taken as far as there is any. */
    money?: number
    by?: Id<'users'>
    change?: Partial<Home>
  },
) {
  const { wallet, people } = (await ctx.db.get('households', _id))!
  const moved = money < 0 ? -payable(wallet, -money) : money
  // Players may have given the townspeople other names.
  const named = (line: string) => withFlatsNames(line, people?.changed ?? {})
  const sum = moved ? ` ${moved < 0 ? '−' : '+'}€${Math.abs(moved)}` : ''
  await patchHousehold(ctx, { _id }, { wallet: wallet + moved })
  await patchTrouble(
    ctx,
    { _id },
    { ...change, said: { text: named(text) + sum, at: Date.now() } },
  )
  await logEvent(ctx, _id, named(diary), {
    kind,
    by,
    money: moved || undefined,
  })
}

const STARTS: Record<TroubleKind, string> = {
  wallet: 'Somebody dropped a wallet in town. The map knows roughly where.',
  leak: 'Water is coming out from under the kitchen sink.',
  parcel: 'The courier left somebody else’s parcel by your door.',
  complaint: 'Herr Brammer is at the door. One of his feet is already inside.',
  scam: 'New message on your phone. It says it is your child.',
  bike: 'Your bike is gone. The lock is still there, in two pieces.',
}

export const hooks: Hooks<'trouble'> = {
  event: async (ctx, { householdId }) => {
    const household = await ctx.db.get('households', householdId)
    if (!household) return false
    const { now, bike, last } = household.trouble ?? {}
    const kind = nextKind(
      { busy: now !== undefined, bikeGone: bike !== undefined, last },
      Math.random(),
    )
    // Two callers at one door are one too many.
    if (!kind || (kind === 'complaint' && household.police?.visit)) return false
    await start(ctx, household, kind)
    return true
  },
}

/** Lets a trouble begin, and sees to it that it ends. */
async function open(
  ctx: MutationCtx,
  household: Doc<'households'>,
  now: Trouble,
  change: Partial<Home> = {},
) {
  await tell(ctx, household, {
    text: STARTS[now.kind],
    change: { ...change, now },
  })
  await ctx.scheduler.runAt(
    now.endsAt - PRESENT_BEFORE_END_MS,
    internal.trouble.lastCall,
    { householdId: household._id, id: now.id },
  )
}

/**
 * The caretaker comes up because of the music, unless he or somebody else is
 * there already. It leaves `last` alone, so other troubles still wait for their
 * evening. See lib/arrivals.ts.
 */
export async function complainAboutMusic(
  ctx: MutationCtx,
  household: Doc<'households'>,
) {
  if (household.trouble?.now || household.police?.visit) return
  await open(ctx, household, beginAboutMusic(crypto.randomUUID(), Date.now()))
}

async function start(
  ctx: MutationCtx,
  household: Doc<'households'>,
  kind: TroubleKind,
) {
  const at = Date.now()
  const id = crypto.randomUUID()
  if (kind !== 'bike') {
    const now = beginTrouble(kind, { id, now: at, roll: Math.random })
    await open(ctx, household, now, { last: kind })
    return
  }
  const { lock = 0 } = household.trouble ?? {}
  if (lock > 0) {
    await tell(ctx, household, {
      text:
        lock > 1
          ? 'Somebody tried to steal your bike. The lock won.'
          : 'Somebody tried to steal your bike. The lock won, but it will not win again.',
      change: { last: kind, lock: lock - 1 || undefined },
    })
    return
  }
  await tell(ctx, household, {
    text: STARTS.bike,
    change: {
      last: kind,
      bike: { id, route: bikeRoute(Math.random), known: 0, back: false },
    },
  })
  await ctx.scheduler.runAt(
    at + STOLEN_BIKE_RETURNS_MS,
    internal.trouble.bikeReturns,
    {
      householdId: household._id,
      id,
    },
  )
}

/** Whether anyone is around who could have done something about it. */
async function someoneCould(ctx: MutationCtx, household: Doc<'households'>) {
  const now = Date.now()
  return (await usersIn(ctx, household._id)).some(
    (one) => one.online && doingOf(one, household, now).state === 'free',
  )
}

/** Notes who is around shortly before the end, and then lets it end. */
export const lastCall = internalMutation({
  args: { householdId: v.id('households'), id: v.string() },
  returns: v.null(),
  handler: async (ctx, { householdId, id }) => {
    const household = await ctx.db.get('households', householdId)
    const now = household?.trouble?.now
    if (!household || now?.id !== id) return null
    const wasThere = await someoneCould(ctx, household)
    await ctx.scheduler.runAt(now.endsAt, internal.trouble.expire, {
      householdId,
      id,
      wasThere,
    })
    return null
  },
})

/** Nobody did anything. It costs something only if somebody could have. */
export const expire = internalMutation({
  args: {
    householdId: v.id('households'),
    id: v.string(),
    wasThere: v.boolean(),
  },
  returns: v.null(),
  handler: async (ctx, { householdId, id, wasThere }) => {
    const household = await ctx.db.get('households', householdId)
    const now = household?.trouble?.now
    if (!household || now?.id !== id) return null
    const fair = wasThere && (await someoneCould(ctx, household))
    const change = { now: undefined }
    switch (now.kind) {
      case 'wallet':
        await tell(ctx, household, {
          text: now.found
            ? `${nameOf(now.owner)} came by for the wallet. You were just about to.`
            : 'Someone else found the wallet. Good for them.',
          change,
        })
        break
      case 'leak':
        await tell(
          ctx,
          household,
          fair
            ? {
                text: 'The water reached the neighbours. They sent a bill, and it was damp.',
                kind: 'repair',
                money: -LEAK_BILL,
                change,
              }
            : {
                text: 'The leak stopped by itself. Herr Brammer denies helping.',
                change,
              },
        )
        break
      case 'parcel':
        await tell(ctx, household, {
          text: 'The courier came back for the parcel. They did not say sorry.',
          change,
        })
        break
      case 'complaint':
        await tell(
          ctx,
          household,
          fair
            ? {
                text: 'Nobody talked to Herr Brammer. He left a note, and an invoice for the note.',
                money: -NOTE_FINE,
                change,
              }
            : {
                text: 'Herr Brammer waited, and then complained to the door instead.',
                change,
              },
        )
        break
      case 'scam':
        await tell(ctx, household, {
          text: 'Your “child” gave up. They always do, at that age.',
          change,
        })
    }
    return null
  },
})

export const bikeReturns = internalMutation({
  args: { householdId: v.id('households'), id: v.string() },
  returns: v.null(),
  handler: async (ctx, { householdId, id }) => {
    const household = await ctx.db.get('households', householdId)
    if (!household || household.trouble?.bike?.id !== id) return null
    await tell(ctx, household, {
      text: 'The lost property office brought your bike back. It smells of adventure.',
      change: { bike: undefined },
    })
    return null
  },
})

/**
 * What is going on. The caller passes their own flat, so this never reads
 * `users` and does not run again when somebody walks. The way to a stolen bike
 * is only sent as far as the players have followed it.
 */
export const view = homeView({
  returns: v.object({
    now: v.union(v.null(), troubleValidator),
    bike: v.union(
      v.null(),
      v.object({
        id: v.string(),
        places: v.array(v.string()),
        found: v.boolean(),
        back: v.boolean(),
        at: v.union(
          v.null(),
          v.object({ x: v.number(), z: v.number(), turn: v.number() }),
        ),
      }),
    ),
    lock: v.number(),
    said: v.union(v.null(), v.object({ text: v.string(), at: v.number() })),
  }),
  of: (home) => {
    const { now, bike, lock, said } = home.trouble ?? {}
    return {
      now: now ?? null,
      bike: bike
        ? {
            id: bike.id,
            places: knownPlaces(bike),
            found: isFound(bike),
            back: bike.back,
            at: bike.at ?? null,
          }
        : null,
      lock: lock ?? 0,
      said: said ?? null,
    }
  },
})
export const current = homeQuery(view)

const TOO_LATE = 'That has been dealt with already.'

/** The trouble that is going on, if it is still the one the player means. */
async function requireTrouble<Kind extends Trouble['kind']>(
  ctx: MutationCtx,
  kind: Kind,
  id: string,
) {
  const caller = await requireHome(ctx)
  const { now } = caller.household.trouble ?? {}
  if (now?.id !== id || now.kind !== kind) throw new ConvexError(TOO_LATE)
  return { ...caller, now: now as Extract<Trouble, { kind: Kind }> }
}

function requireMoney({ wallet }: Doc<'households'>, price: number) {
  if (wallet < price) throw new ConvexError(`You are €${price - wallet} short.`)
}

const id = { id: v.string() }

export const pickUpWallet = mutation({
  args: id,
  returns: v.null(),
  handler: async (ctx, args) => {
    const { household, now } = await requireTrouble(ctx, 'wallet', args.id)
    if (now.found) throw new ConvexError('Your partner was faster.')
    await patchTrouble(ctx, household, { now: { ...now, found: true } })
    return null
  },
})

export const settleWallet = mutation({
  args: { ...id, keep: v.boolean() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { user, household, name, now } = await requireTrouble(
      ctx,
      'wallet',
      args.id,
    )
    if (!now.found) throw new ConvexError('You have to find it first.')
    const owner = nameOf(now.owner)
    const change = { now: undefined }
    if (args.keep) {
      await offend(ctx, user._id, 'wallet')
      await tell(ctx, household, {
        text: `${name} kept the cash and put the empty wallet in the post. ${owner} is not fooled.`,
        money: now.cash,
        by: user._id,
        change,
      })
    } else
      await tell(ctx, household, {
        text: `${name} brought the wallet back. ${owner} counted it twice, then said thanks.`,
        money: finderReward(now.cash),
        by: user._id,
        change,
      })
    return null
  },
})

export const turnOffWater = mutation({
  args: id,
  returns: v.null(),
  handler: async (ctx, args) => {
    const { user, household, name, now } = await requireTrouble(
      ctx,
      'leak',
      args.id,
    )
    if (!now.open) return null
    await mopped(ctx, { user, household, name }, { ...now, open: false })
    return null
  },
})

export const mop = mutation({
  args: { ...id, puddle: v.number() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { user, household, name, now } = await requireTrouble(
      ctx,
      'leak',
      args.id,
    )
    // Two mops in one puddle are fine.
    if (!now.puddles.includes(args.puddle)) return null
    if (!canMop(now, args.puddle))
      throw new ConvexError('It comes straight back. Turn the water off first.')
    await mopped(
      ctx,
      { user, household, name },
      { ...now, puddles: now.puddles.filter((one) => one !== args.puddle) },
    )
    return null
  },
})

async function mopped(
  ctx: MutationCtx,
  { user, household, name }: Awaited<ReturnType<typeof requireHome>>,
  now: Extract<Trouble, { kind: 'leak' }>,
) {
  if (!isDry(now)) return await patchTrouble(ctx, household, { now })
  await tell(ctx, household, {
    text: `${name} got the last of the water up. The floor has never been this clean.`,
    by: user._id,
    change: { now: undefined },
  })
}

export const callPlumber = mutation({
  args: id,
  returns: v.null(),
  handler: async (ctx, args) => {
    const { user, household, name } = await requireTrouble(ctx, 'leak', args.id)
    requireMoney(household, PLUMBER_PRICE)
    await tell(ctx, household, {
      text: `${name} called a plumber. He turned one screw and sighed for ten minutes.`,
      kind: 'repair',
      money: -PLUMBER_PRICE,
      by: user._id,
      change: { now: undefined },
    })
    return null
  },
})

export const settleParcel = mutation({
  args: { ...id, open: v.boolean() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { user, household, name, now } = await requireTrouble(
      ctx,
      'parcel',
      args.id,
    )
    const owner = nameOf(now.owner)
    const change = { now: undefined }
    if (!args.open) {
      await tell(ctx, household, {
        text: `${name} carried the parcel to ${owner}, who checked the tape.`,
        money: parcelTip(Math.random()),
        by: user._id,
        change,
      })
      return null
    }
    const inside: { what: string; money?: number; item?: string } = pickOne(
      PARCEL_CONTENTS,
      Math.random(),
    )
    const { item } = inside
    if (item)
      await patchHousehold(ctx, household, ({ inventory }) => ({
        inventory: { ...inventory, [item]: (inventory[item] ?? 0) + 1 },
      }))
    await offend(ctx, user._id, 'parcel')
    await tell(ctx, household, {
      text: `${name} opened ${owner}’s parcel. Inside: ${inside.what}.`,
      money: inside.money,
      by: user._id,
      change,
    })
    return null
  },
})

export const answerDoor = mutation({
  args: {
    ...id,
    answer: v.union(
      v.literal('sorry'),
      v.literal('partner'),
      v.literal('pet'),
      v.literal('argue'),
    ),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { user, household, name } = await requireTrouble(
      ctx,
      'complaint',
      args.id,
    )
    const { answer } = args
    const { petName } = household
    const residents = await usersIn(ctx, household._id)
    const partner = residents.find((one) => one._id !== user._id)?.name
    if (answer === 'partner' && residents.length < MAX_PLAYERS)
      throw new ConvexError('You live alone. He knows.')
    if (answer === 'sorry') requireMoney(household, APOLOGY_PRICE)
    const { money, won } = caretakersVerdict(answer, Math.random())
    const texts = {
      sorry: `${name} apologised and paid into the stairwell fund. There is a stairwell fund.`,
      partner: `${name} told Herr Brammer it was ${partner}. He wrote it down, in pen.`,
      pet: won
        ? `${name} blamed ${petName}. Herr Brammer said “typical” and went home happy.`
        : `${name} blamed ${petName}. Herr Brammer charges extra for pets.`,
      argue: won
        ? `${name} argued with Herr Brammer and won. He paid for his own ruler.`
        : `${name} argued with Herr Brammer. He had read the house rules. He wrote the house rules.`,
    }
    await tell(ctx, household, {
      text: texts[answer],
      money,
      by: user._id,
      change: { now: undefined },
    })
    return null
  },
})

export const answerScam = mutation({
  args: {
    ...id,
    answer: v.union(v.literal('pay'), v.literal('block'), v.literal('play')),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { user, household, name, now } = await requireTrouble(
      ctx,
      'scam',
      args.id,
    )
    const change = { now: undefined }
    const by = user._id
    if (args.answer === 'pay') {
      requireMoney(household, now.asks)
      await tell(ctx, household, {
        text: `${name} sent money to “Mum’s favourite”. ${name} has no children.`,
        money: -now.asks,
        by,
        change,
      })
    } else if (args.answer === 'block')
      await tell(ctx, household, {
        text: `${name} blocked a child who never writes anyway.`,
        by,
        change,
      })
    else {
      const money = scamOutcome(Math.random())
      await tell(ctx, household, {
        text:
          money > 0
            ? `${name} kept the scammer busy until they paid to make it stop.`
            : money < 0
              ? `${name} played along a bit too well and bought them a gift card.`
              : `${name} told the scammer about ${household.petName} until they blocked ${name}.`,
        money,
        by,
        change,
      })
    }
    return null
  },
})

/** The stolen bike, if it is still the one the player means. */
function requireBike(household: Doc<'households'>, id: string): StolenBike {
  const bike = household.trouble?.bike
  if (bike?.id !== id) throw new ConvexError(TOO_LATE)
  return bike
}

/** Looks at the lock or at a clue, which tells where to go next. */
export const followClue = mutation({
  args: { ...id, step: v.number() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { household } = await requireHome(ctx)
    const bike = requireBike(household, args.id)
    // Both looking at the same clue is one step, not two.
    if (args.step !== bike.known || isFound(bike)) return null
    await patchTrouble(ctx, household, {
      bike: { ...bike, known: bike.known + 1 },
    })
    return null
  },
})

export const getBikeBack = mutation({
  args: { ...id, pay: v.boolean() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { user, household, name } = await requireHome(ctx)
    const bike = requireBike(household, args.id)
    if (!isFound(bike)) throw new ConvexError('You have to find it first.')
    if (bike.back) throw new ConvexError('Your partner was faster.')
    const change = { bike: { ...bike, back: true } }
    if (args.pay) {
      requireMoney(household, BIKE_PRICE)
      await tell(ctx, household, {
        text: `${name} bought your stolen bike back. The money went into a jar marked “honesty”.`,
        money: -BIKE_PRICE,
        by: user._id,
        change,
      })
      return null
    }
    const seen = isTheftSeen(Math.random())
    if (seen) await offend(ctx, user._id, 'bike')
    await tell(ctx, household, {
      text: seen
        ? `${name} took your bike back. A curtain moved, and somebody wrote something down.`
        : `${name} took your bike back. Nobody saw a thing.`,
      by: user._id,
      change,
    })
    return null
  },
})

/**
 * Remembers where the bike was put down. Also for someone who is no longer
 * free: that is often why they let go of it.
 */
export const putBikeDown = mutation({
  args: { ...id, x: v.number(), z: v.number(), turn: v.number() },
  returns: v.null(),
  handler: async (ctx, { id: bikeId, x, z, turn }) => {
    const { household } = await requireHousehold(ctx)
    const bike = household.trouble?.bike
    if (bike?.id !== bikeId || !bike.back || !isInTown({ x, z, turn }))
      return null
    await patchTrouble(ctx, household, {
      bike: { ...bike, at: { x, z, turn } },
    })
    return null
  },
})

export const lockBike = mutation({
  args: id,
  returns: v.null(),
  handler: async (ctx, args) => {
    const { user, household, name } = await requireHome(ctx)
    if (!requireBike(household, args.id).back)
      throw new ConvexError('You have to find it first.')
    await tell(ctx, household, {
      text: `${name} brought the bike home and locked it to something heavier.`,
      by: user._id,
      change: { bike: undefined },
    })
    return null
  },
})

export const buyLock = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household, name } = await requireHome(ctx)
    if (household.trouble?.bike)
      throw new ConvexError('There is no bike to lock.')
    if (household.trouble?.lock)
      throw new ConvexError('It has a good lock already.')
    requireMoney(household, LOCK_PRICE)
    await tell(ctx, household, {
      text: `${name} bought a lock that weighs more than the bike.`,
      money: -LOCK_PRICE,
      by: user._id,
      change: { lock: LOCK_LASTS },
    })
    return null
  },
})
