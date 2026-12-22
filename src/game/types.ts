import type { FunctionReturnType } from 'convex/server'
import type { api } from '../../convex/_generated/api'

export type House = NonNullable<
  FunctionReturnType<typeof api.households.current>
>
export type Me = NonNullable<FunctionReturnType<typeof api.users.me>>
export type Landing = NonNullable<
  FunctionReturnType<typeof api.neighbours.landing>
>
