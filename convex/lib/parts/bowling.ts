import type { Home } from '../bowling.ts'
import type { bowling as rows } from '../rows/bowling.ts'
import { inOrder } from './lists.ts'
import { byUser, definePart, ofUsers } from './part.ts'

export const bowling = definePart<Home, typeof rows>({
  toRows: ({ game, records }) => ({
    game: game && { nextPlayer: game.turn, standing: game.standing },
    player: game?.players.map((player, position) => ({ ...player, position })),
    lastThrow: game?.last && {
      player: game.last.player,
      place: game.last.place,
      aim: game.last.aim,
      power: game.last.power,
      stood: game.last.stood,
      happenedAt: game.last.at,
    },
    record: ofUsers(records, (record) => record),
  }),
  fromRows: ({
    game: [game],
    player: players,
    lastThrow: [last],
    record: records,
  }) => ({
    game: game && {
      players: inOrder(players).map(({ userId, pins }) => ({ userId, pins })),
      turn: game.nextPlayer,
      standing: game.standing,
      last: last && {
        player: last.player,
        place: last.place,
        aim: last.aim,
        power: last.power,
        stood: last.stood,
        at: last.happenedAt,
      },
    },
    records: byUser(records, ({ wins, best }) => ({ wins, best })),
  }),
})
