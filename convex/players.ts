import { MAX_HEALTH } from './lib/health'
import { homeQuery, homeView } from './lib/homeView'

export const view = homeView(['players'], (home) => {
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
})
export const current = homeQuery(view)
