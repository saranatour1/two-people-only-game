import type { museum as rows } from '../rows/museum.ts'
import { FRAU_EBEL, toyValidator } from '../museum.ts'
import type { Game, Home } from '../museum.ts'
import { inOrder } from './lists.ts'
import { byUser, definePart, ofUsers } from './part.ts'

const TOYS = toyValidator.members.map(({ value }) => value)

const playerRows = ({ players, pieces }: Game) =>
  Array.from(
    { length: Math.max(players.length, pieces.length) },
    (_, position) => {
      const player = players.at(position)
      const isFrauEbel = player === FRAU_EBEL
      return {
        position,
        userId: isFrauEbel ? undefined : player,
        isFrauEbel,
        pieces: pieces.at(position),
      }
    },
  )

export const museum = definePart<Home, typeof rows>({
  toRows: ({ paidUntil, honoured, toys, chalk, game, wins }) => ({
    card: { endsAt: paidUntil, isFree: honoured },
    toy: TOYS.flatMap((name) => {
      const startedAt = toys?.[name]
      return startedAt === undefined ? [] : { name, startedAt }
    }),
    chalkboard: chalk && { userId: chalk.by, text: chalk.text },
    boardGame: game && {
      code: game.id,
      nextPlayer: game.turn,
      rolled: game.rolled,
      count: game.count,
      winner: game.winner,
    },
    boardGamePlayer: game && playerRows(game),
    lastBoardGameMove: game?.last && {
      player: game.last.side,
      rolled: game.last.die,
      piece: game.last.move?.piece,
      movedFrom: game.last.move?.from,
      movedTo: game.last.move?.to,
      kickedPiece: game.last.move?.kicks?.piece,
      kickedFrom: game.last.move?.kicks?.from,
    },
    boardGameWins: ofUsers(wins, (count) => ({ count })),
  }),
  fromRows: ({
    card: [card],
    toy: museumToy,
    chalkboard: [chalk],
    boardGame: [game],
    boardGamePlayer,
    lastBoardGameMove: [last],
    boardGameWins,
  }) => {
    const players = inOrder(boardGamePlayer)
    return {
      paidUntil: card?.endsAt,
      honoured: card?.isFree,
      toys: Object.fromEntries(
        museumToy.map(({ name, startedAt }) => [name, startedAt]),
      ),
      chalk: chalk && { text: chalk.text, by: chalk.userId },
      game: game && {
        id: game.code,
        players: players.flatMap(({ isFrauEbel, userId }) =>
          isFrauEbel ? FRAU_EBEL : (userId ?? []),
        ),
        pieces: players.flatMap(({ pieces }) => (pieces ? [pieces] : [])),
        turn: game.nextPlayer,
        rolled: game.rolled,
        count: game.count,
        last: last && {
          side: last.player,
          die: last.rolled,
          move:
            last.piece === undefined
              ? null
              : {
                  piece: last.piece,
                  from: last.movedFrom ?? 0,
                  to: last.movedTo ?? 0,
                  kicks:
                    last.kickedPiece === undefined
                      ? null
                      : { piece: last.kickedPiece, from: last.kickedFrom ?? 0 },
                },
        },
        winner: game.winner,
      },
      wins: byUser(boardGameWins, ({ count }) => count),
    }
  },
})
