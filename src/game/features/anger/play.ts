import type { MoveId } from '../moves/moves.ts'

/** Who is on stage. `them` did it, and `you` tell the story. */
export type Role = 'them' | 'you' | 'pet'
export type Cue = {
  /** Seconds after the curtain opens. */
  at: number
  who: Role
  /** Walks there, looking ahead. */
  to?: readonly [x: number, z: number]
  /** Looks this way, once they have arrived. */
  turn?: number
  move?: MoveId | null
  holds?: string | null
}
export type Play = {
  seconds: number
  /** What stands on the stage. */
  set: ReadonlyArray<'bowl' | 'box' | 'bed' | 'door' | 'pillow'>
  starts: Partial<
    Record<Role, { x: number; z: number; turn: number; holds?: string }>
  >
  /** In the order of their times. */
  cues: ReadonlyArray<Cue>
  /** One line at a time, on a card below the stage. */
  lines: ReadonlyArray<{ at: number; text: string }>
}

/** Metres a second. */
const STAGE_SPEEDS = { them: 1.5, you: 1.5, pet: 0.9 }

/** Where someone is and what they do at a moment of the play. */
export function bodyAt(play: Play, who: Role, time: number) {
  const start = play.starts[who]
  if (!start) return null
  let { x, z, turn } = start
  let holds = start.holds ?? null
  let doing = null as { id: MoveId; count: number } | null
  let speed = 0
  const own = play.cues.filter((cue) => cue.who === who && cue.at <= time)
  own.forEach((cue, index) => {
    // Until the next cue sends them somewhere else.
    const until = own.slice(index + 1).find(({ to }) => to)?.at ?? time
    speed = cue.to ? 0 : speed
    if (cue.to) {
      const [dx, dz] = [cue.to[0] - x, cue.to[1] - z]
      const far = Math.hypot(dx, dz)
      const gone = Math.min(far, (until - cue.at) * STAGE_SPEEDS[who])
      const arrived = gone >= far
      if (far > 0) {
        x += (dx / far) * gone
        z += (dz / far) * gone
        turn = Math.atan2(dx, dz)
      }
      if (!arrived) speed = STAGE_SPEEDS[who]
      else if (cue.turn !== undefined) turn = cue.turn
    } else if (cue.turn !== undefined && speed === 0) turn = cue.turn
    if (cue.move !== undefined)
      doing = cue.move && { id: cue.move, count: index + 1 }
    if (cue.holds !== undefined) holds = cue.holds
  })
  return { x, z, turn, speed, doing, holds }
}

export const lineAt = ({ lines }: Play, time: number) =>
  lines.filter(({ at }) => at <= time).at(-1)?.text ?? null
