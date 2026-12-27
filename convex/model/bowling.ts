import { ConvexError } from 'convex/values'
import type { MutationCtx } from '../_generated/server'
import { requireHome, requireOpen } from '../lib/access'
import * as rules from '../lib/bowling'
import { doingOf } from '../lib/doing'
import type { Hooks } from '../lib/features'
import { mutation } from '../lib/functions'
import { homeView } from '../lib/homeView'
import { logEvent } from '../lib/house'
import { partPatcher, patchHousehold } from '../lib/household'
import type { Household } from '../lib/household'
import { requireMoney } from '../lib/money'
import { residentsOf } from '../lib/residents'
import { without } from '../lib/select'
import { usersIn } from '../lib/users'

const patchBowling = partPatcher('bowling')

export const hooks: Hooks<'bowling'> = {
  movingOut: async (ctx, { userId, householdId }) => {
    await patchBowling(ctx, { _id: householdId }, ({ records, game }) => ({
      records: without(records, userId),
      game: game?.players.some((player) => player.userId === userId)
        ? undefined
        : game,
    }))
    return undefined
  },
}

export const view = homeView(['bowling'], (home) => home.bowling ?? {})

async function requireInside(ctx: MutationCtx) {
  const caller = await requireHome(ctx, 'bowling')
  if (caller.user.spot?.place !== rules.PLACE)
    throw new ConvexError('You have to be there for that.')
  return caller
}

const start = mutation({
  args: {},
  handler: async (ctx) => {
    const { user, household, name } = await requireInside(ctx)
    await requireOpen(ctx, household, 'bowling')
    const now = Date.now()
    const partner = (await residentsOf(ctx, household._id)).find(
      (one) =>
        one._id !== user._id &&
        one.online &&
        one.spot?.place === rules.PLACE &&
        doingOf(one, household, now).state === 'free',
    )
    const together = [user, ...(partner ? [partner] : [])]
    const running = household.bowling?.game
    if (
      running &&
      !rules.isOver(running) &&
      running.players.length === together.length &&
      running.players.some(({ userId }) => userId === user._id)
    )
      throw new ConvexError('Finish this game first.')
    const price = rules.PRICE * together.length
    requireMoney(household, price)
    await patchHousehold(ctx, household, 'bowling', ({ wallet, bowling }) => ({
      wallet: wallet - price,
      bowling: {
        ...bowling,
        game: rules.newGame(together.map(({ _id }) => _id)),
      },
    }))
    await logEvent(
      ctx,
      household._id,
      partner
        ? `${name} and ${partner.name ?? 'Someone'} rented shoes that many feet have been in, and went bowling.`
        : `${name} went bowling alone. The shoes are rented, too.`,
      { kind: 'bowling', by: user._id, money: -price },
    )
    return null
  },
})

const bowl = mutation({
  args: rules.throwValidator.fields,
  handler: async (ctx, thrown) => {
    const { user, household } = await requireInside(ctx)
    const game = household.bowling?.game
    if (!game || rules.isOver(game))
      throw new ConvexError('Start a new game at the counter first.')
    if (game.players[game.turn].userId !== user._id)
      throw new ConvexError('It is not your turn.')
    if (!rules.isThrow(thrown))
      throw new ConvexError('Nobody throws like that.')
    const now = Date.now()
    if (game.last && now < game.last.at + rules.rollsMs(game.last))
      throw new ConvexError('Wait until the pins are up again.')
    const next = rules.play(game, thrown, now)
    await patchBowling(ctx, household, ({ records }) => ({
      game: next,
      records: rules.isOver(next) ? rules.recordsAfter(records, next) : records,
    }))
    if (rules.isOver(next)) await writeDown(ctx, household, next)
    return null
  },
})

async function writeDown(
  ctx: MutationCtx,
  household: Household,
  game: rules.Game,
) {
  const residents = await usersIn(ctx, household._id)
  const results = game.players.map(({ userId, pins }) => ({
    userId,
    name: residents.find(({ _id }) => _id === userId)?.name ?? 'Someone',
    points: rules.pointsOf(pins),
  }))
  const winner = rules.winnerOf(game)
  const [first, second] = winner === 1 ? [...results].reverse() : results
  await logEvent(
    ctx,
    household._id,
    !second
      ? `${first.name} bowled ${first.points} points. Nobody was there to see it.`
      : winner === null
        ? `${first.name} and ${second.name} both bowled ${first.points} points. Nobody is happy with that.`
        : `${first.name} beat ${second.name} at bowling, ${first.points} to ${second.points}.`,
    {
      kind: 'bowling',
      by: winner === null && second ? undefined : first.userId,
    },
  )
}

export const bowlingApi = { start, bowl }
