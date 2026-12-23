import { useQuery } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { api } from '../../convex/_generated/api'
import type { Id } from '../../convex/_generated/dataModel'
import { keepSame } from './keep-same'

type Views = NonNullable<FunctionReturnType<typeof api.home.current>>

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
  const all = useQuery(api.home.current, args)
  return all ? settled(all)[name] : all
}
