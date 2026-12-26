import type { FunctionReturnType } from 'convex/server'
import type { api } from '~/lib/api'
import type { Current } from './memory'

export type House = NonNullable<Current['house']>
export type Me = Current['me']
export type Landing = NonNullable<
  FunctionReturnType<typeof api.neighbours.landing>
>
