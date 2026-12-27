import { v } from 'convex/values'

const user = { userId: v.id('users') }

export const bowling = {
  game: { nextPlayer: v.number(), standing: v.number() },
  player: { ...user, position: v.number(), pins: v.array(v.number()) },
  lastThrow: {
    player: v.number(),
    place: v.number(),
    aim: v.number(),
    power: v.number(),
    stood: v.number(),
    happenedAt: v.number(),
  },
  record: { ...user, wins: v.number(), best: v.number() },
}
