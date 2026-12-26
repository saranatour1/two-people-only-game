import { MAX_HEALTH } from '../lib/health'
import { homeQuery, homeView } from '../lib/homeView'

export const view = homeView((home) => {
  return home.residents.map((_id) => {
    const player = home.players?.[_id]
    return {
      _id,
      deadUntil: player?.deadUntil ?? null,
      hospitalUntil: player?.hospitalUntil ?? null,
      downAt: player?.downAt ?? null,
      jailUntil: player?.jailUntil ?? null,
      shiftEndsAt: home.shiftEnds[_id] ?? null,
      asleepSince: player?.asleepSince ?? null,
      health: player?.health ?? MAX_HEALTH,
    }
  })
})
const current = homeQuery(view)

export const playersApi = { current }
