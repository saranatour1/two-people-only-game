import { useQuery } from 'convex/react'
import { api } from '../../../../convex/_generated/api'
import { takeHome } from '../../../../convex/lib/family'
import type { House } from '../../types'

/** What a shift is worth to you once the tax office is done with it. */
export function usePay(house: Pick<House, '_id'> | null | undefined) {
  const family = useQuery(
    api.family.current,
    house ? { householdId: house._id } : 'skip',
  )
  return (pay: number) => takeHome(pay, family?.taxClass ?? 'I')
}
