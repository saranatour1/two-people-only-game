import type { Id } from '../../convex/_generated/dataModel'
import { keepSame } from './keep-same'
import type { Current } from './memory'
import { useCurrent } from './use-current'

type Views = NonNullable<Current['views']>

const settled = keepSame<Views>()

/**
 * What one feature shows of the flat. Undefined while it loads. All features
 * share one query, so a change in the flat is one call and not one for each. A
 * view stays the same object until something in it changes.
 */
export function useHome<Name extends keyof Views>(
  name: Name,
  args: { householdId: Id<'households'> } | 'skip',
): Views[Name] | null | undefined {
  const { current } = useCurrent()
  if (args === 'skip' || current === undefined) return undefined
  return current?.views ? settled(current.views)[name] : null
}
