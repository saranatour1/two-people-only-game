import { getAuthUserId } from '@convex-dev/auth/server'
import type { QueryCtx } from '../_generated/server'
import { placesOf, stepsIn } from '../lib/coordinates'
import { query } from '../lib/functions'
import { getHousehold, residentsIn } from '../lib/household'
import { litRooms } from '../lib/rooms'
import { homeIdOf, lookOf, playerOf } from '../lib/users'

const INDOORS = [
  'visit',
  'stairs',
  'store',
  'permit-office',
  'work-office',
  'bowling',
  'museum',
  'museum-up',
  'museum-top',
] as const

async function homesPlaying(ctx: QueryCtx) {
  const userId = await getAuthUserId(ctx)
  const mine = userId && (await homeIdOf(ctx, userId))
  if (!mine) return []
  return (await litRooms(ctx))
    .map(({ householdId }) => householdId)
    .filter((householdId) => householdId !== mine)
}

async function usersPlaying(ctx: QueryCtx) {
  const residents = await Promise.all(
    (await homesPlaying(ctx)).map((id) => residentsIn(ctx, id)),
  )
  return residents.flat().map(({ userId }) => userId)
}

const people = query({
  args: {},
  handler: async (ctx) => {
    const homes = await Promise.all(
      (await homesPlaying(ctx)).map((id) =>
        getHousehold(ctx, id, 'players', 'residents'),
      ),
    )
    const found = await Promise.all(
      homes
        .filter((home) => home !== null)
        .flatMap(({ _id: householdId, residents, players }) =>
          residents.map(async (userId, resident) => {
            const player = await playerOf(ctx, userId)
            if (!player?.online) return null
            const { deadUntil, hospitalUntil, jailUntil, downAt, asleepSince } =
              players?.[userId] ?? {}
            return {
              userId,
              householdId,
              resident,
              name: player.name ?? 'Someone',
              look: await lookOf(ctx, userId),
              job: player.shift?.name ?? null,
              deadUntil: deadUntil ?? null,
              hospitalUntil: hospitalUntil ?? null,
              jailUntil: jailUntil ?? null,
              isUp: !downAt && !asleepSince,
            }
          }),
        ),
    )
    return found.filter((one) => one !== null)
  },
})

const steps = query({
  args: {},
  handler: async (ctx) => await stepsIn(ctx, await usersPlaying(ctx), ['town']),
})

const indoors = query({
  args: {},
  handler: async (ctx) => await placesOf(ctx, await usersPlaying(ctx), INDOORS),
})

export const townApi = { people, steps, indoors }
