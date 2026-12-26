import type { FunctionReturnType } from 'convex/server'
import type { api } from '~/lib/api'

export type Current = NonNullable<FunctionReturnType<typeof api.game.current>>
export type Views = NonNullable<Current['views']>

export const write = (build: string, current: Current): string | null =>
  current.house && JSON.stringify({ build, current })

export function read(
  build: string,
  written: string | null,
  now: number,
): Current | undefined {
  if (!written) return undefined
  try {
    const memory = JSON.parse(written) as { build: string; current: Current }
    if (memory.build !== build) return undefined
    const { me, house, views } = memory.current
    const isOver = (shift: Current['me']['shift']) =>
      shift !== null && shift.endsAt <= now
    return {
      views,
      me: isOver(me.shift) ? { ...me, shift: null } : me,
      house: house && {
        ...house,
        players: house.players.map((player) =>
          isOver(player.shift) ? { ...player, shift: null } : player,
        ),
      },
    }
  } catch {
    return undefined
  }
}
