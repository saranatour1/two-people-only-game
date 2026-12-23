import type { FunctionReturnType } from 'convex/server'
import type { api } from '../../convex/_generated/api'

export type Current = NonNullable<FunctionReturnType<typeof api.game.current>>

/**
 * What the game last showed, written down for the next visit. `build` keeps a new
 * version from reading what an old one wrote. Nobody without a flat is worth it.
 */
export const write = (build: string, current: Current): string | null =>
  current.house && JSON.stringify({ build, current })

/** Undefined for anything that this version did not write. */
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
    // A shift that has ended since would put you in town for nothing.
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
