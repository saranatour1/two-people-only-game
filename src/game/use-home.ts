import type { Id } from '../../convex/_generated/dataModel'
import { keepSame } from './keep-same'
import type { Views } from './memory'
import { useCurrent } from './use-current'

const settled = keepSame<Views>()

export function useHome<Name extends keyof Views>(
  name: Name,
  args: { householdId: Id<'households'> } | 'skip',
): Views[Name] | null | undefined {
  const { current } = useCurrent()
  if (args === 'skip' || current === undefined) return undefined
  return current?.views ? settled(current.views)[name] : null
}
