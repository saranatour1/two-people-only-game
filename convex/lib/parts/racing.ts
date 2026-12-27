import type { racing as rows } from '../rows/racing.ts'
import type { State } from '../racing.ts'
import { byUser, definePart, ofUsers } from './part.ts'

export const racing = definePart<State, typeof rows>({
  toRows: ({ startsAt, endedAt, rounds, scores }) => ({
    carRace: { startedAt: startsAt, endedAt },
    carRaceRound: ofUsers(rounds, (round) => round),
    carRaceScore: ofUsers(scores, (score) => score),
  }),
  fromRows: ({ carRace: [race], carRaceRound, carRaceScore }) => ({
    startsAt: race?.startedAt,
    endedAt: race?.endedAt,
    rounds: byUser(carRaceRound, ({ timeMs, gaveUp }) => ({ timeMs, gaveUp })),
    scores: byUser(carRaceScore, ({ wins, bestMs }) => ({ wins, bestMs })),
  }),
})
