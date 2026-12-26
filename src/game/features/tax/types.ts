import type { FunctionReturnType } from 'convex/server'
import type { api } from '~/lib/api'

export type TaxYear = NonNullable<FunctionReturnType<typeof api.tax.current>>
export type Sent = NonNullable<TaxYear['sent']>
