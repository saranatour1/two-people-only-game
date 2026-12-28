import { getAuthUserId } from '@convex-dev/auth/server'
import type { QueryCtx } from '../_generated/server'
import { placesOf, stepsIn } from '../lib/coordinates'
import { query } from '../lib/functions'
import { playerTimesIn, residentsIn } from '../lib/household'
import { litRooms } from '../lib/rooms'
import { homeIdOf, lookOf, playersIn } from '../lib/users'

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
      (await homesPlaying(ctx)).map(async (householdId) => {
        const [residents, { players }] = await Promise.all([
          playersIn(ctx, householdId),
          playerTimesIn(ctx, householdId),
        ])
        return { householdId, residents, players }
      }),
    )
    const found = await Promise.all(
      homes.flatMap(({ householdId, residents, players }) =>
        residents.map(
          async ({ _id: userId, name, online, shift }, resident) => {
            if (!online) return null
            const { deadUntil, hospitalUntil, jailUntil, downAt, asleepSince } =
              players?.[userId] ?? {}
            return {
              userId,
              householdId,
              resident,
              name: name ?? 'Someone',
              look: await lookOf(ctx, userId),
              job: shift?.name ?? null,
              deadUntil: deadUntil ?? null,
              hospitalUntil: hospitalUntil ?? null,
              jailUntil: jailUntil ?? null,
              isUp: !downAt && !asleepSince,
            }
          },
        ),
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
