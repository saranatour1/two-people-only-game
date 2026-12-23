import { DEATH_MS } from './lib/death'
import type { Hooks } from './lib/features'
import { letBothDie } from './lib/players'

export const hooks: Hooks<'death'> = {
  healthGone: async (ctx, { userId }) =>
    await letBothDie(ctx, userId, DEATH_MS),
}
