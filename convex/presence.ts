import { presenceApi } from './model/presence'
import { stepsApi } from './model/steps'

export { checkOut } from './model/presence'
export const { partnerStep, walk } = stepsApi
export const { checkIn, walked, partnerSteps, partner } = presenceApi
