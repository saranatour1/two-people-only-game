import { houseApi } from './model/house'

export { deliver, finishShift, needAlarm } from './model/house'
export const {
  order,
  pickUp,
  feed,
  play,
  takeBoxFromTrash,
  playWithBox,
  pickUpBox,
  startShift,
  quitShift,
} = houseApi
