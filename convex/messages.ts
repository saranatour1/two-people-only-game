import { messagesApi } from './model/messages'

export { clearRoom } from './model/messages'
export const { list, unread, send, townPages, town, townLatest, sendToTown } =
  messagesApi
