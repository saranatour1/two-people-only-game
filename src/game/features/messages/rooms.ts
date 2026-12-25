import type { RefObject } from 'react'

export type Room = 'home' | 'town'

export type Talk = {
  room: Room
  partner: { id: string; name: string } | null
  unread: number
  hasTownNews: boolean
  drafts: RefObject<Map<string, string>>
  onSelect: (room: Room) => void
  onShown: (room: Room | null) => void
  onRead: Record<Room, (at: number) => void>
}

export const otherThan = (room: Room): Room =>
  room === 'home' ? 'town' : 'home'
