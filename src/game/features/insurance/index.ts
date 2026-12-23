import type { Feature } from '../feature'
import { useInsurance } from './use-insurance'

/** The Krankenkasse: a card that expires, the photo for the next, a doctor. */
export const insurance: Feature = { use: useInsurance }
