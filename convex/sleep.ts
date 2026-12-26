import { sleepApi } from './model/sleep'

export { bedtime } from './model/sleep'
export const {
  goToBed,
  wake,
  wakePartner,
  collect,
  loadCar,
  cashIn,
  pickUp,
  openPile,
  current,
  meanwhile,
} = sleepApi
