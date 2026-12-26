import type { Id } from '../_generated/dataModel'
import type { MutationCtx } from '../_generated/server'
import { taughtBy } from './cooking'
import { logEvent } from './house'
import { named } from './recipes'
import { getHousehold, patchHousehold } from './household'

export async function learn(
  ctx: MutationCtx,
  {
    householdId,
    userId,
  }: { householdId: Id<'households'>; userId: Id<'users'> },
  lesson: string,
  text = '',
): Promise<string> {
  const recipe = taughtBy(lesson)
  const house = await getHousehold(ctx, householdId, 'kitchen')
  if (!recipe || !house || house.kitchen?.learned?.includes(recipe.id))
    return text
  const { id, name, needs } = recipe
  const news = `New recipe: ${name}, with ${named(needs)}.`
  const said = [text, news].filter(Boolean).join(' ')
  await patchHousehold(ctx, house, 'kitchen', ({ kitchen = {} }) => ({
    kitchen: {
      ...kitchen,
      learned: [...(kitchen.learned ?? []), id],
      said: { text: said, at: Date.now() },
    },
  }))
  await logEvent(ctx, householdId, `You two learned to cook ${name}.`, {
    kind: 'recipe',
    by: userId,
  })
  return said
}
