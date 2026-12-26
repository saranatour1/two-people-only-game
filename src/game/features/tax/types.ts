import type { Views } from '../../memory'

export type TaxYear = NonNullable<Views['tax']>
export type Sent = NonNullable<TaxYear['sent']>
