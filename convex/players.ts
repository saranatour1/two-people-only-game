import { v } from 'convex/values'
import { MAX_HEALTH } from './lib/health'
import { homeQuery, homeView } from './lib/homeView'

const time = v.union(v.null(), v.number())

export const view = homeView({
  returns: v.array(
    v.object({
      _id: v.id('users'),
      deadUntil: time,
      hospitalUntil: time,
      downAt: time,
      jailUntil: time,
      shiftEndsAt: time,
      asleepSince: time,
      health: v.number(),
    }),
  ),
  of: (home) => {
    return home.residents.map((_id) => {
      const player = home.players?.[_id]
      return {
        _id,
        deadUntil: player?.deadUntil ?? null,
        hospitalUntil: player?.hospitalUntil ?? null,
        downAt: player?.downAt ?? null,
        jailUntil: player?.jailUntil ?? null,
        shiftEndsAt: player?.shiftEndsAt ?? null,
        asleepSince: player?.asleepSince ?? null,
        health: player?.health ?? MAX_HEALTH,
      }
    })
  },
})
export const current = homeQuery(view)
