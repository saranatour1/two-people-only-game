import { Bouquet, Chocolates } from './props'

// One file, so that `lazy` loads both at once.
export const gifts = { flowers: Bouquet, chocolates: Chocolates }
