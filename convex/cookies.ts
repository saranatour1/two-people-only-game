import { ConvexError, v } from 'convex/values'
import { requireHome } from './lib/access'
import {
  COOKIE_HEALS,
  APOLOGY_COSTS,
  areCookiesOut,
  crumbsValidator,
  howValidator,
} from './lib/cookies'
import { mutation } from './lib/functions'
import { logEvent, patchHousehold } from './lib/house'
import {
  afterBrokenCookies,
  afterForgiving,
  isFurious,
  afterSmallFavour,
} from './lib/people'
import { heal } from './lib/players'
import {
  inWordsOfFlat,
  knownTo,
  nameOf,
  patchTown,
  remember,
  reply,
  townOf,
} from './people'

/** Grandma's plate of cookies is in pieces, and she knows who it was. */
export const smash = mutation({
  args: {
    how: howValidator,
    /** Null where nobody will see the crumbs. */
    crumbs: v.union(v.null(), crumbsValidator),
  },
  returns: v.null(),
  handler: async (ctx, { how, crumbs }) => {
    const { user, household, name } = await requireHome(ctx)
    const now = Date.now()
    // Your partner was quicker.
    if (!areCookiesOut(townOf(household).cookies ?? null, now)) return null
    const grandma = nameOf(household, 'grandma')
    const text = {
      smashed: `${name} smashed ${grandma}’s cookies. On purpose. She is furious.`,
      dropped: `${name} dropped ${grandma}’s cookies. She is furious.`,
      knocked: `${name} ran into ${grandma}’s cookies. She is furious.`,
    }[how]
    const known = knownTo(household, user._id, 'grandma')
    await remember(
      ctx,
      household,
      user._id,
      'grandma',
      afterBrokenCookies(known, now),
    )
    await patchTown(ctx, household, () => ({
      cookies: { goneAt: now, broken: crumbs },
      // Nobody has to ring for this.
      rangAt: now,
      news: { text, at: now },
    }))
    await logEvent(ctx, household._id, text, { kind: 'cookies', by: user._id })
    return null
  },
})

/** Brings her the plate in one piece. There is one cookie in it for you. */
export const bringIn = mutation({
  args: {},
  returns: reply,
  handler: async (ctx) => {
    const { user, household, name } = await requireHome(ctx)
    const now = Date.now()
    if (!areCookiesOut(townOf(household).cookies ?? null, now))
      throw new ConvexError('That plate is long gone.')
    const known = knownTo(household, user._id, 'grandma')
    await remember(ctx, household, user._id, 'grandma', afterSmallFavour(known))
    await patchTown(ctx, household, () => ({ cookies: { goneAt: now } }))
    await heal(ctx, user._id, COOKIE_HEALS)
    await logEvent(
      ctx,
      household._id,
      `${name} carried ${nameOf(household, 'grandma')}’s cookies in and got one.`,
      { kind: 'people', by: user._id },
    )
    return inWordsOfFlat(
      household,
      'Eleven. I counted. You may have one. One.',
      'glad',
      true,
    )
  },
})

/** Pays for the butter, and for her nerves. */
export const sorry = mutation({
  args: {},
  returns: reply,
  handler: async (ctx) => {
    const { user, household, name } = await requireHome(ctx)
    const known = knownTo(household, user._id, 'grandma')
    if (!isFurious(known, Date.now()))
      throw new ConvexError('She has calmed down by herself.')
    if (household.wallet < APOLOGY_COSTS)
      throw new ConvexError(
        `Butter does not grow on trees. Come back with €${APOLOGY_COSTS}.`,
      )
    await patchHousehold(ctx, household, ({ wallet }) => ({
      wallet: wallet - APOLOGY_COSTS,
    }))
    await remember(ctx, household, user._id, 'grandma', afterForgiving(known))
    await logEvent(
      ctx,
      household._id,
      `${name} said sorry to ${nameOf(household, 'grandma')} and paid for the cookies.`,
      { kind: 'people', by: user._id, money: -APOLOGY_COSTS },
    )
    return inWordsOfFlat(
      household,
      'Hm. That covers the butter. My nerves are extra.',
      'cross',
    )
  },
})
