import { takeHome } from '../../../../convex/lib/family'
import type { House } from '../../types'
import { useHome } from '../../use-home'

/** What a shift is worth to you once the tax office is done with it. */
export function usePay(house: Pick<House, '_id'> | null | undefined) {
  const family = useHome('family', house ? { householdId: house._id } : 'skip')
  return (pay: number) => takeHome(pay, family?.taxClass ?? 'I')
}
