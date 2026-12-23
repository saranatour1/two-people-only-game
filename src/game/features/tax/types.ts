import type { FunctionReturnType } from 'convex/server'
import type { api } from '../../../../convex/_generated/api'

export type TaxYear = NonNullable<FunctionReturnType<typeof api.tax.current>>
export type Sent = NonNullable<TaxYear['sent']>
