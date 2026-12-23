import { getAuthUserId } from '@convex-dev/auth/server'
import { ConvexError, v } from 'convex/values'
import { internal } from './_generated/api'
import type { Doc, Id } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import { internalMutation, mutation, query } from './_generated/server'
import { annoyPartner } from './anger'
import { requireHome } from './lib/access'
import { doingOf } from './lib/doing'
import type { Hooks } from './lib/features'
import { logEvent, patchHousehold } from './lib/house'
import * as rules from './lib/museum'
import { residentsOf, usersIn } from './lib/residents'

const patchMuseum = (
  ctx: MutationCtx,
  household: Pick<Doc<'households'>, '_id'>,
  change: (museum: rules.Home) => Partial<rules.Home>,
) =>
  patchHousehold(ctx, household, ({ museum = {} }) => ({
    museum: { ...museum, ...change(museum) },
  }))

export const hooks: Hooks<'museum'> = {
  // A game takes both of them. Whoever stays keeps the card and the chalk.
  movingOut: async (ctx, { userId, householdId }) => {
    await patchMuseum(ctx, { _id: householdId }, ({ wins = {}, game }) => {
      const { [userId]: _, ...left } = wins
      return {
        wins: left,
        game: game?.players.includes(userId) ? undefined : game,
      }
    })
    return undefined
  },
}

/** Home, free, and on one of the floors. */
async function requireInside(ctx: MutationCtx, floor: rules.Floor) {
  const caller = await requireHome(ctx)
  if (caller.user.spot?.place !== floor)
    throw new ConvexError('You have to be there for that.')
  return caller
}

const foundPawn = (household: Doc<'households'>) =>
  household.people?.eggs?.includes(rules.PAWN) ?? false

export const current = query({
  args: { householdId: v.id('households') },
  returns: v.union(
    v.null(),
    v.object({ ...rules.home.fields, foundPawn: v.boolean() }),
  ),
  handler: async (ctx, { householdId }) => {
    const userId = await getAuthUserId(ctx)
    const home = await ctx.db.get('households', householdId)
    if (!userId || !home?.residents?.includes(userId)) return null
    return { ...home.museum, foundPawn: foundPawn(home) }
  },
})

/** Walks in. The first one of the day buys a card for you both. */
export const enter = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household, name } = await requireHome(ctx)
    const now = Date.now()
    if (rules.hasCard(household.museum, now)) return null
    if (household.wallet < rules.CARD_PRICE)
      throw new ConvexError(
        `You are €${rules.CARD_PRICE - household.wallet} short.`,
      )
    await patchHousehold(ctx, household, ({ wallet, museum }) => ({
      wallet: wallet - rules.CARD_PRICE,
      museum: { ...museum, paidUntil: now + rules.CARD_MS },
    }))
    await logEvent(
      ctx,
      household._id,
      `${name} bought a family card for the Spielmuseum.`,
      { kind: 'museum', by: user._id, money: -rules.CARD_PRICE },
    )
    return null
  },
})

/** Pulls a string or winds something up. It runs for both of you. */
export const wind = mutation({
  args: { toy: rules.toyValidator },
  returns: v.null(),
  handler: async (ctx, { toy }) => {
    const { household } = await requireInside(ctx, rules.TOYS[toy].floor)
    const now = Date.now()
    if (rules.running(household.museum?.toys?.[toy], toy, now) !== null)
      return null
    await patchMuseum(ctx, household, ({ toys }) => ({
      toys: { ...toys, [toy]: now },
    }))
    return null
  },
})

/** Writes on the blackboard for whoever comes up next. Nothing wipes it. */
export const write = mutation({
  args: { text: v.string() },
  returns: v.null(),
  handler: async (ctx, { text }) => {
    const { user, household } = await requireInside(ctx, 'museum-top')
    const chalk = rules.chalked(text)
    if (chalk.length > rules.MAX_CHALK)
      throw new ConvexError('The board is not that big.')
    await patchMuseum(ctx, household, () => ({
      chalk: chalk ? { text: chalk, by: user._id } : undefined,
    }))
    return null
  },
})

export const returnPawn = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household, name } = await requireInside(ctx, 'museum-top')
    if (household.museum?.honoured) return null
    if (!foundPawn(household))
      throw new ConvexError('You do not have it. It must be somewhere outside.')
    await patchMuseum(ctx, household, () => ({ honoured: true }))
    await logEvent(
      ctx,
      household._id,
      `${name} brought the missing chess piece back to the Spielmuseum. Whoever lives here gets in for free now.`,
      { kind: 'museum', by: user._id },
    )
    return null
  },
})

const die = () => 1 + Math.floor(Math.random() * 6)

/** Stores what happened in the game, and everything that follows from it. */
async function advance(
  ctx: MutationCtx,
  household: Doc<'households'>,
  game: rules.Game,
) {
  await patchMuseum(ctx, household, () => ({ game }))
  const mover = game.last && game.players[game.last.side]
  const kicks = game.last?.move?.kicks
  if (
    mover &&
    mover !== rules.DESK &&
    kicks &&
    kicks.from >= rules.NEARLY_HOME &&
    !game.players.includes(rules.DESK)
  )
    await annoyPartner(ctx, mover, { kind: 'kicked' })
  if (game.winner !== undefined) await finish(ctx, household, game)
  else await callDesk(ctx, household._id, game)
}

async function callDesk(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  { id, count, players, turn }: rules.Game,
) {
  if (players[turn] !== rules.DESK) return
  await ctx.scheduler.runAfter(
    rules.DESK_THINKS_MS,
    internal.museum.deskPlays,
    { householdId, id, count },
  )
}

async function finish(
  ctx: MutationCtx,
  household: Doc<'households'>,
  { players, winner }: rules.Game,
) {
  const residents = await usersIn(ctx, household._id)
  const nameOf = (who: string) =>
    who === rules.DESK
      ? rules.DESK_NAME
      : (residents.find(({ _id }) => _id === who)?.name ?? 'Someone')
  const first = players[winner!]
  const second = players[rules.other(winner!)]
  if (first !== rules.DESK && second !== rules.DESK)
    await patchMuseum(ctx, household, ({ wins = {} }) => ({
      wins: { ...wins, [first]: (wins[first] ?? 0) + 1 },
    }))
  await logEvent(
    ctx,
    household._id,
    first === rules.DESK
      ? `${rules.DESK_NAME} won against ${nameOf(second)} at the Spielmuseum. It was not close.`
      : `${nameOf(first)} won against ${nameOf(second)} at the Spielmuseum.`,
    { kind: 'museum', by: first === rules.DESK ? undefined : first },
  )
}

/** Sets the pieces up, against your partner if they are here too. */
export const newGame = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household } = await requireInside(ctx, 'museum-up')
    const partner = (await residentsOf(ctx, household._id)).find(
      (one) =>
        one._id !== user._id &&
        one.online &&
        one.spot?.place === 'museum-up' &&
        doingOf(one, household, Date.now()).state === 'free',
    )
    const running = household.museum?.game
    if (
      partner &&
      running?.winner === undefined &&
      running?.players.includes(user._id) &&
      running.players.includes(partner._id)
    )
      throw new ConvexError('Finish this game first.')
    // Whoever asks for a game lets the other one begin.
    await advance(ctx, household, {
      id: crypto.randomUUID(),
      players: [user._id, partner?._id ?? rules.DESK],
      pieces: rules.newPieces(),
      turn: partner ? 1 : 0,
      count: 0,
    })
    return null
  },
})

/** The running game, if it is the caller's turn in it. */
async function requireTurn(ctx: MutationCtx) {
  const { user, household } = await requireInside(ctx, 'museum-up')
  const game = household.museum?.game
  if (!game || game.winner !== undefined)
    throw new ConvexError('Set up a new game first.')
  if (game.players[game.turn] !== user._id)
    throw new ConvexError('It is not your turn.')
  return { household, game }
}

export const roll = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { household, game } = await requireTurn(ctx)
    if (game.rolled !== undefined) throw new ConvexError('You have rolled.')
    await advance(ctx, household, rules.roll(game, die()))
    return null
  },
})

export const move = mutation({
  args: { piece: v.number(), to: v.number() },
  returns: v.null(),
  handler: async (ctx, { piece, to }) => {
    const { household, game } = await requireTurn(ctx)
    if (game.rolled === undefined) throw new ConvexError('Roll first.')
    const chosen = rules
      .movesFor(game.pieces, game.turn, game.rolled)
      .find((one) => one.piece === piece && one.to === to)
    if (!chosen) throw new ConvexError('That piece cannot go there.')
    await advance(ctx, household, rules.play(game, game.rolled, chosen))
    return null
  },
})

/** One step of Frau Ebel's turn. Does nothing if the game has moved on. */
export const deskPlays = internalMutation({
  args: { householdId: v.id('households'), id: v.string(), count: v.number() },
  returns: v.null(),
  handler: async (ctx, { householdId, id, count }) => {
    const household = await ctx.db.get('households', householdId)
    const game = household?.museum?.game
    if (!household || game?.id !== id || game.count !== count) return null
    if (game.winner !== undefined || game.players[game.turn] !== rules.DESK)
      return null
    const next =
      game.rolled === undefined
        ? rules.roll(game, die())
        : rules.play(
            game,
            game.rolled,
            rules.deskChoice(
              rules.movesFor(game.pieces, game.turn, game.rolled),
            ),
          )
    await advance(ctx, household, next)
    return null
  },
})
