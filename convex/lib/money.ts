import { ConvexError } from 'convex/values'
import type { MutationCtx } from '../_generated/server'
import { patchHousehold } from './household'
import type { Household } from './household'

export function requireMoney(
  { wallet }: Pick<Household, 'wallet'>,
  price: number,
): void {
  if (wallet < price) throw new ConvexError(`You are €${price - wallet} short.`)
}

export const pay = (
  ctx: MutationCtx,
  home: Pick<Household, '_id'>,
  price: number,
): Promise<void> =>
  patchHousehold(ctx, home, (now) => {
    requireMoney(now, price)
    return { wallet: now.wallet - price }
  })
