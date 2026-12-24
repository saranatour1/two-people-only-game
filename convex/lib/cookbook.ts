import type { Id } from '../_generated/dataModel'
import type { MutationCtx } from '../_generated/server'
import { taughtBy } from './cooking'
import { logEvent, patchHousehold } from './house'
import { named } from './recipes'

/**
 * Call it where something happens that teaches a flat a recipe, with what the
 * game says about that anyway. Nothing happens for those who know it already.
 */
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
  const house = await ctx.db.get('households', householdId)
  if (!recipe || !house || house.kitchen?.learned?.includes(recipe.id))
    return text
  const { id, name, needs } = recipe
  const news = `New recipe: ${name}, with ${named(needs)}.`
  const said = [text, news].filter(Boolean).join(' ')
  await patchHousehold(ctx, house, ({ kitchen = {} }) => ({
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
