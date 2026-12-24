import { getAuthUserId } from '@convex-dev/auth/server'
import { ConvexError, v } from 'convex/values'
import { internal } from './_generated/api'
import type { Doc, Id } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import { query } from './_generated/server'
import { requireHome } from './lib/access'
import { FLATS_PER_BUILDING } from './lib/catalog'
import { doingOf } from './lib/doing'
import type { Hooks } from './lib/features'
import { internalMutation, mutation } from './lib/functions'
import { logEvent, patchHousehold } from './lib/house'
import {
  ANSWERS,
  DEAL_MS,
  NEXT_PAVEMENT_BOX_MS,
  LISTEN_AGAIN_MS,
  PAVEMENTS,
  RESALE,
  RESTOCK_MS,
  SURPRISE_PRICE,
  NEXT_OBSESSION_AFTER_MS,
  collectorValidator,
  cheapOffer,
  findObsession,
  findPiece,
  findValidator,
  haggle as answerTo,
  isComplete,
  isGrumpy,
  newsValidator,
  obsessionWith,
  oneOfEach,
  rollPiece,
  sharesObsession,
  piecesForSale,
} from './lib/obsessions'
import type { Collector, Piece } from './lib/obsessions'
import { usersIn } from './lib/residents'
import { addTrash } from './trash'
import { homeQuery, homeView } from './lib/homeView'

type News = typeof newsValidator.type

const pick = <T>(list: ReadonlyArray<T>): T =>
  list[Math.floor(Math.random() * list.length)]
const collectorIn = (home: Doc<'households'>, userId: Id<'users'>) =>
  home.obsessions?.players?.[userId]

function requirePiece(id: string): Piece {
  const piece = findPiece(id)
  if (!piece) throw new ConvexError('Nobody collects that.')
  return piece
}

/** The caller, home and free, and obsessed. */
async function requireCollector(ctx: MutationCtx) {
  const caller = await requireHome(ctx)
  const collector = collectorIn(caller.household, caller.user._id)
  const obsession = findObsession(collector?.obsession)
  if (!collector || !obsession)
    throw new ConvexError('You are not obsessed with anything yet.')
  return { ...caller, collector, obsession }
}

/** Changes one collector, working from what is stored now. */
async function patchCollector(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  userId: Id<'users'>,
  change: (collector: Collector) => Partial<Collector>,
) {
  await patchHousehold(ctx, { _id: householdId }, (house) => {
    const collector = collectorIn(house, userId)
    if (!collector) return {}
    const { obsessions } = house
    return {
      obsessions: {
        ...obsessions,
        players: {
          ...obsessions?.players,
          [userId]: { ...collector, ...change(collector) },
        },
      },
    }
  })
}

const tell = async (
  ctx: MutationCtx,
  householdId: Id<'households'>,
  news: Omit<News, 'at'>,
) =>
  await patchHousehold(ctx, { _id: householdId }, ({ obsessions }) => ({
    obsessions: { ...obsessions, news: { ...news, at: Date.now() } },
  }))

/** Pays from the shared wallet, as it is now. */
async function payFromWallet(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  price: number,
) {
  await patchHousehold(ctx, { _id: householdId }, ({ wallet }) => {
    if (wallet < price)
      throw new ConvexError(`You are €${price - wallet} short.`)
    return { wallet: wallet - price }
  })
}

/** Puts a piece in a collection. The last one missing is worth a line. */
async function givePiece(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  owner: { _id: Id<'users'>; name?: string },
  pieceId: string,
) {
  const obsession = obsessionWith(pieceId)!
  let completed = false
  await patchCollector(ctx, householdId, owner._id, ({ pieces }) => {
    const after = { ...pieces, [pieceId]: (pieces[pieceId] ?? 0) + 1 }
    completed = !isComplete(obsession, pieces) && isComplete(obsession, after)
    return { pieces: after, fedAt: Date.now() }
  })
  // The one it replaces, which never had an opinion.
  if (pieceId === 'ai-toothbrush')
    await addTrash(ctx, householdId, 'toothbrush')
  if (!completed) return
  await tell(ctx, householdId, {
    kind: 'complete',
    by: owner._id,
    piece: pieceId,
  })
  await logEvent(
    ctx,
    householdId,
    `${owner.name ?? 'Someone'} owns all the ${obsession.name} there are, and feels nothing.`,
    { kind: 'obsession', by: owner._id },
  )
}

/** What both residents collect, and what waits outside. Never reads `users`. */
export const view = homeView({
  returns: v.object({
    players: v.record(v.id('users'), collectorValidator),
    find: v.union(v.null(), findValidator),
    news: v.union(v.null(), newsValidator),
  }),
  of: (home) => {
    const { players = {}, find = null, news = null } = home.obsessions ?? {}
    return { players, find, news }
  },
})
export const current = homeQuery(view)

const spare = (collector: Collector | undefined, piece: string | undefined) =>
  piece !== undefined && (collector?.pieces[piece] ?? 0) > 1

/** One fewer of a piece. The last one comes off the board on the landing. */
const withoutOnePiece =
  (piece: string) =>
  ({ pieces, swap: up }: Collector) => ({
    pieces: { ...pieces, [piece]: pieces[piece] - 1 },
    swap: up === piece && pieces[piece] <= 2 ? undefined : up,
  })

/** The spare pieces that neighbours put up on the landing. */
export const board = query({
  args: { householdId: v.id('households') },
  returns: v.array(
    v.object({
      flat: v.number(),
      piece: v.string(),
      /** The obsession they want something for in return. */
      wants: v.string(),
      mine: v.boolean(),
    }),
  ),
  handler: async (ctx, { householdId }) => {
    const userId = await getAuthUserId(ctx)
    const home = await ctx.db.get('households', householdId)
    if (!userId || !home?.residents?.includes(userId)) return []
    const { building } = home
    if (building === undefined) return []
    const flats = await ctx.db
      .query('households')
      .withIndex('by_building_and_flat', (q) => q.eq('building', building))
      .take(FLATS_PER_BUILDING)
    return flats.flatMap(({ _id, flat, obsessions }) =>
      Object.values(obsessions?.players ?? {}).flatMap((collector) =>
        spare(collector, collector.swap)
          ? [
              {
                flat: flat!,
                piece: collector.swap!,
                wants: collector.obsession,
                mine: _id === householdId,
              },
            ]
          : [],
      ),
    )
  },
})

/** Starts an obsession, or gets over one for the next. The pieces stay. */
export const choose = mutation({
  args: { obsession: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { user, household, name } = await requireHome(ctx)
    const obsession = findObsession(args.obsession)
    if (!obsession) throw new ConvexError('Nobody is obsessed with that.')
    const before = collectorIn(household, user._id)
    if (before?.obsession === obsession.id) return null
    const old = findObsession(before?.obsession)
    const now = Date.now()
    if (
      before &&
      old &&
      !isComplete(old, before.pieces) &&
      now - before.since < NEXT_OBSESSION_AFTER_MS
    )
      throw new ConvexError(`You are not over ${old.name} yet.`)
    await patchHousehold(ctx, household, ({ obsessions }) => ({
      obsessions: {
        ...obsessions,
        players: {
          ...obsessions?.players,
          [user._id]: {
            obsession: obsession.id,
            since: now,
            fedAt: now,
            pieces: before?.pieces ?? {},
            offers: [],
            stockedAt: 0,
            swap: before?.swap,
          },
        },
      },
    }))
    await logEvent(
      ctx,
      household._id,
      old
        ? `${name} is over ${old.name}. It is ${obsession.name} now.`
        : `${name} is only a little interested in ${obsession.name}.`,
      { kind: 'obsession', by: user._id },
    )
    await sortOutBox(ctx, household._id)
    await putOutBox(ctx, household._id)
    return null
  },
})

/** Something out of a box that somebody in this flat collects. */
function rollFind({ obsessions }: Doc<'households'>) {
  const collectors = Object.values(obsessions?.players ?? {})
  const obsession = collectors.length
    ? findObsession(pick(collectors).obsession)
    : undefined
  return obsession && rollPiece(obsession, 'pavement', Math.random).id
}

/** Somebody puts a box out on the pavement, unless it is too soon. */
async function putOutBox(ctx: MutationCtx, householdId: Id<'households'>) {
  const household = await ctx.db.get('households', householdId)
  if (!household || household.obsessions?.find) return
  if ((household.obsessions?.nextFindAt ?? 0) > Date.now()) return
  const piece = rollFind(household)
  if (!piece) return
  await patchHousehold(ctx, household, ({ obsessions }) => ({
    obsessions: {
      ...obsessions,
      find: {
        id: crypto.randomUUID(),
        piece,
        place: pick(PAVEMENTS).id,
      },
    },
  }))
}

/** Changes what is in the box when nobody collects such things any more. */
async function sortOutBox(ctx: MutationCtx, householdId: Id<'households'>) {
  await patchHousehold(ctx, { _id: householdId }, (house) => {
    const { obsessions } = house
    const { find, players = {}, news } = obsessions ?? {}
    const wanted = Object.values(players).some(
      ({ obsession }) => find && obsession === obsessionWith(find.piece)?.id,
    )
    const piece = wanted ? find?.piece : rollFind(house)
    return {
      obsessions: {
        ...obsessions,
        find: find && piece ? { ...find, piece } : undefined,
        news: Object.keys(players).length ? news : undefined,
      },
    }
  })
}

/** No box before then, and one as soon as it is time. */
async function waitForBox(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  until: number,
) {
  await patchHousehold(ctx, { _id: householdId }, ({ obsessions }) => ({
    obsessions: { ...obsessions, nextFindAt: until },
  }))
  await ctx.scheduler.runAt(until, internal.obsessions.placeFind, {
    householdId,
  })
}
const nextGap = () =>
  NEXT_PAVEMENT_BOX_MS.min +
  Math.random() * (NEXT_PAVEMENT_BOX_MS.max - NEXT_PAVEMENT_BOX_MS.min)

export const placeFind = internalMutation({
  args: { householdId: v.id('households') },
  returns: v.null(),
  handler: async (ctx, { householdId }) => {
    await putOutBox(ctx, householdId)
    return null
  },
})

/**
 * Takes what is in the box. It belongs to whoever collects such things, so you
 * can find something for your partner without an obsession of your own.
 */
export const takeFind = mutation({
  args: { id: v.string() },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const { user, household, name } = await requireHome(ctx)
    const find = household.obsessions?.find
    if (find?.id !== id) throw new ConvexError('Someone was faster.')
    const { piece } = find
    const others = (await usersIn(ctx, household._id)).filter(
      ({ _id }) => _id !== user._id,
    )
    const collectors = [user, ...others].filter(({ _id }) =>
      collectorIn(household, _id),
    )
    const owner =
      collectors.find(
        ({ _id }) =>
          collectorIn(household, _id)?.obsession === obsessionWith(piece)?.id,
      ) ?? collectors[0]
    if (!owner) throw new ConvexError('Nobody at home wants that.')
    const mine = owner._id === user._id
    await patchHousehold(ctx, household, ({ obsessions }) => ({
      obsessions: { ...obsessions, find: undefined },
    }))
    await tell(ctx, household._id, {
      kind: 'found',
      by: user._id,
      piece,
      owner: owner._id,
    })
    await givePiece(ctx, household._id, owner, piece)
    await logEvent(
      ctx,
      household._id,
      `${name} found this on the pavement${mine ? '' : ` for ${owner.name}`}: ${findPiece(piece)?.name}.`,
      { kind: 'obsession', by: user._id },
    )
    await waitForBox(ctx, household._id, Date.now() + nextGap())
    return null
  },
})

/** Puts new things up for sale, once the old ones have been there a while. */
export const browse = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household, collector, obsession } =
      await requireCollector(ctx)
    const now = Date.now()
    if (now - collector.stockedAt < RESTOCK_MS) return null
    const bargains = collector.offers.filter(
      ({ until }) => until && until > now,
    )
    const fresh = piecesForSale(
      obsession,
      collector.pieces,
      Math.random,
      bargains[0]?.piece,
    )
    await patchCollector(ctx, household._id, user._id, () => ({
      stockedAt: now,
      offers: [
        ...bargains,
        ...fresh.map((one) => ({
          ...one,
          id: crypto.randomUUID(),
          haggled: false,
        })),
      ],
    }))
    return null
  },
})

function requireOffer(collector: Collector, offerId: string) {
  const offer = collector.offers.find(({ id }) => id === offerId)
  if (!offer || (offer.until && offer.until <= Date.now()))
    throw new ConvexError('Sold. To someone faster.')
  return offer
}

const withoutOffer =
  (offerId: string) =>
  ({ offers }: Collector) => ({
    offers: offers.filter(({ id }) => id !== offerId),
  })

export const buy = mutation({
  args: { offerId: v.string() },
  returns: v.null(),
  handler: async (ctx, { offerId }) => {
    const { user, household, name, collector } = await requireCollector(ctx)
    const { piece, price } = requireOffer(collector, offerId)
    await payFromWallet(ctx, household._id, price)
    await patchCollector(ctx, household._id, user._id, withoutOffer(offerId))
    await logEvent(
      ctx,
      household._id,
      `${name} needed this: ${requirePiece(piece).name}.`,
      { kind: 'obsession', by: user._id, money: -price },
    )
    await givePiece(ctx, household._id, user, piece)
    return null
  },
})

/** Asks for a better price. They may take it badly. */
export const haggle = mutation({
  args: { offerId: v.string() },
  returns: v.string(),
  handler: async (ctx, { offerId }) => {
    const { user, household, collector } = await requireCollector(ctx)
    const offer = requireOffer(collector, offerId)
    if (offer.haggled) throw new ConvexError('You have asked already.')
    const { answer, price } = answerTo(
      offer.price,
      isGrumpy(collector.fedAt, Date.now()),
      Math.random,
    )
    await patchCollector(ctx, household._id, user._id, (now) =>
      answer === 'insulted'
        ? withoutOffer(offerId)(now)
        : {
            offers: now.offers.map((one) =>
              one.id === offerId ? { ...one, price, haggled: true } : one,
            ),
          },
    )
    return pick(ANSWERS[answer])
  },
})

/** A closed box with something in it. Nobody has ever bought only one. */
export const surprise = mutation({
  args: {},
  returns: v.string(),
  handler: async (ctx) => {
    const { user, household, name, obsession } = await requireCollector(ctx)
    await payFromWallet(ctx, household._id, SURPRISE_PRICE)
    const piece = rollPiece(obsession, 'surprise', Math.random)
    await logEvent(
      ctx,
      household._id,
      `${name} opened a surprise box: ${piece.name}.`,
      { kind: 'obsession', by: user._id, money: -SURPRISE_PRICE },
    )
    await givePiece(ctx, household._id, user, piece.id)
    return piece.id
  },
})

/** Sells one too many back to town, for much less than it cost. */
export const sell = mutation({
  args: { piece: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { user, household, name, collector } = await requireCollector(ctx)
    const piece = requirePiece(args.piece)
    if (!spare(collector, piece.id))
      throw new ConvexError('You cannot part with your only one.')
    const price = RESALE[piece.rarity]
    await patchCollector(
      ctx,
      household._id,
      user._id,
      withoutOnePiece(piece.id),
    )
    await patchHousehold(ctx, household, ({ wallet }) => ({
      wallet: wallet + price,
    }))
    await logEvent(ctx, household._id, `${name} let go of a ${piece.name}.`, {
      kind: 'obsession',
      by: user._id,
      money: price,
    })
    return null
  },
})

/** Listening to your partner go on about it. It helps them, not you. */
export const listen = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household, name } = await requireHome(ctx)
    const now = Date.now()
    const partner = (await usersIn(ctx, household._id)).find(
      ({ _id }) => _id !== user._id,
    )
    const collector = partner && collectorIn(household, partner._id)
    const obsession = findObsession(collector?.obsession)
    if (!partner || !collector || !obsession)
      throw new ConvexError('They have nothing to say.')
    if (!partner.online || doingOf(partner, household, now).state !== 'free')
      throw new ConvexError('They cannot talk right now.')
    if (now - collector.fedAt < LISTEN_AGAIN_MS)
      throw new ConvexError('You have heard enough for now.')
    await patchCollector(ctx, household._id, partner._id, () => ({
      fedAt: now,
    }))
    await tell(ctx, household._id, {
      kind: 'talk',
      by: partner._id,
      line: pick(obsession.talk),
    })
    if (isGrumpy(collector.fedAt, now))
      await logEvent(
        ctx,
        household._id,
        `${name} asked ${partner.name} about ${obsession.name}. On purpose.`,
        { kind: 'obsession', by: user._id },
      )
    return null
  },
})

/** Talking to someone in town with the same obsession helps as well. */
export async function soothedByTown(
  ctx: MutationCtx,
  userId: Id<'users'>,
  townspersonId: string,
): Promise<void> {
  const user = await ctx.db.get('users', userId)
  if (!user?.householdId) return
  await patchCollector(ctx, user.householdId, userId, ({ obsession }) =>
    sharesObsession(townspersonId, obsession) ? { fedAt: Date.now() } : {},
  )
}

/** Puts a spare piece up on the landing, or takes it down with null. */
export const offerSwap = mutation({
  args: { piece: v.union(v.null(), v.string()) },
  returns: v.null(),
  handler: async (ctx, { piece }) => {
    const { user, household, collector } = await requireCollector(ctx)
    if (piece !== null && !spare(collector, piece))
      throw new ConvexError('You cannot part with your only one.')
    await patchCollector(ctx, household._id, user._id, () => ({
      swap: piece ?? undefined,
    }))
    return null
  },
})

/**
 * Swaps a spare piece for a neighbour's, only one for one and equally rare, so
 * that nothing of value can be given away. Both get something they collect.
 */
export const swap = mutation({
  args: { flat: v.number(), piece: v.string(), mine: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { user, household, name, collector } = await requireCollector(ctx)
    const { building } = household
    const neighbour =
      building === undefined || args.flat === household.flat
        ? null
        : await ctx.db
            .query('households')
            .withIndex('by_building_and_flat', (q) =>
              q.eq('building', building).eq('flat', args.flat),
            )
            .first()
    const offering =
      neighbour?.residents?.filter((_id) => {
        const theirs = collectorIn(neighbour, _id)
        return theirs?.swap === args.piece && spare(theirs, args.piece)
      }) ?? []
    if (!neighbour || !offering.length)
      throw new ConvexError('That one is gone.')
    const [wanted, given] = [requirePiece(args.piece), requirePiece(args.mine)]
    if (!spare(collector, given.id))
      throw new ConvexError('You cannot part with your only one.')
    const other = offering.find(
      (_id) =>
        collectorIn(neighbour, _id)?.obsession === obsessionWith(given.id)?.id,
    )
    if (
      !other ||
      wanted.rarity !== given.rarity ||
      wanted.id === given.id ||
      collector.obsession !== obsessionWith(wanted.id)?.id
    )
      throw new ConvexError('That is not a fair swap.')
    await patchCollector(
      ctx,
      household._id,
      user._id,
      withoutOnePiece(given.id),
    )
    await patchCollector(ctx, neighbour._id, other, (theirs) => ({
      ...withoutOnePiece(wanted.id)(theirs),
      swap: undefined,
    }))
    const them = await ctx.db.get('users', other)
    for (const [home, owner, got, who] of [
      [household, user, wanted, name],
      [neighbour, them, given, them?.name ?? 'Someone'],
    ] as const) {
      if (!owner) continue
      await tell(ctx, home._id, {
        kind: 'swapped',
        by: owner._id,
        piece: got.id,
      })
      await givePiece(ctx, home._id, owner, got.id)
      await logEvent(
        ctx,
        home._id,
        `${who} swapped with a neighbour and got this: ${got.name}.`,
        { kind: 'obsession', by: owner._id },
      )
    }
    return null
  },
})

export const hooks: Hooks<'obsessions'> = {
  /** The grumpy buy something by accident. The others are only tempted. */
  event: async (ctx, { userId, householdId }) => {
    const household = await ctx.db.get('households', householdId)
    const user = await ctx.db.get('users', userId)
    const collector = household && collectorIn(household, userId)
    const obsession = findObsession(collector?.obsession)
    if (!household || !user || !collector || !obsession) return false
    const now = Date.now()
    if (isGrumpy(collector.fedAt, now)) {
      const common = piecesForSale(obsession, {}, Math.random).find(
        ({ piece }) => findPiece(piece)?.rarity === 'common',
      )
      // Never more than a third of what there is, so there is still cat food.
      if (common && common.price * 3 <= household.wallet) {
        await payFromWallet(ctx, householdId, common.price)
        await tell(ctx, householdId, {
          kind: 'impulse',
          by: userId,
          piece: common.piece,
        })
        await givePiece(ctx, householdId, user, common.piece)
        await logEvent(
          ctx,
          householdId,
          `${user.name ?? 'Someone'} does not remember ordering this: ${findPiece(common.piece)?.name}.`,
          { kind: 'obsession', by: userId, money: -common.price },
        )
        return true
      }
    }
    if (collector.offers.some(({ until }) => until && until > now)) return false
    const bargain = {
      ...cheapOffer(obsession, collector.pieces, Math.random),
      id: crypto.randomUUID(),
      haggled: false,
      until: now + DEAL_MS,
    }
    await patchCollector(ctx, householdId, userId, ({ offers }) => ({
      // The one before it has run out, and nobody asks two prices for one.
      offers: [
        bargain,
        ...offers.filter(
          ({ until, piece }) => !until && piece !== bargain.piece,
        ),
      ],
    }))
    return true
  },

  movingOut: async (ctx, { userId, householdId }) => {
    const household = await ctx.db.get('households', householdId)
    const collector = household && collectorIn(household, userId)
    if (!collector) return undefined
    await patchHousehold(ctx, household, ({ obsessions }) => {
      const { [userId]: _, ...players } = obsessions?.players ?? {}
      return { obsessions: { ...obsessions, players } }
    })
    await sortOutBox(ctx, householdId)
    const { obsession, since, fedAt, pieces } = collector
    const { find, nextFindAt } = household.obsessions ?? {}
    return {
      obsession,
      since,
      fedAt,
      pieces: oneOfEach(pieces),
      nextFindAt: find ? Date.now() + nextGap() : nextFindAt,
    }
  },

  movedIn: async (ctx, { userId, householdId }, kept) => {
    if (!kept?.obsession) return
    const { obsession, since = 0, fedAt = 0, pieces = {} } = kept
    await patchHousehold(ctx, { _id: householdId }, ({ obsessions }) => ({
      obsessions: {
        ...obsessions,
        players: {
          ...obsessions?.players,
          [userId]: {
            obsession,
            since,
            fedAt,
            pieces,
            offers: [],
            stockedAt: 0,
          },
        },
      },
    }))
    const home = await ctx.db.get('households', householdId)
    const until = kept.nextFindAt ?? 0
    // A box that is there already may stay.
    if (
      !home?.obsessions?.find &&
      until > Math.max(Date.now(), home?.obsessions?.nextFindAt ?? 0)
    )
      await waitForBox(ctx, householdId, until)
    await putOutBox(ctx, householdId)
  },
}
