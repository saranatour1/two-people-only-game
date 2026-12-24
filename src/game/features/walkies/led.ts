import { mover, walker } from '../../world/walker'
import { placeBeside } from './steer'
import type { Free } from './steer'

type Body = { x: number; z: number; turn: number; speed: number }

/** Side by side: how far apart two people are, holding hands. */
const HAND_IN_HAND_APART_M = 0.72
const TAKES_MS = 450

/** On the left of whoever leads, or behind them where that is too narrow. */
export const besideLeader = (
  leader: { x: number; z: number; turn: number },
  free: Free,
) => {
  const at = placeBeside(leader, HAND_IN_HAND_APART_M, 0)
  return free(at.x, at.z) ? at : placeBeside(leader, 0, -0.7)
}

/** The hand you hold, if you are the one who leads. Not state: it is read every frame. */
export const lead = {
  isHeld: false,
  since: -Infinity,
  free: (() => true) as Free,
}
export function holdHand(isHeld: boolean, free: Free = lead.free) {
  if (lead.isHeld !== isHeld) lead.since = performance.now()
  lead.isHeld = isHeld
  lead.free = free
}

/**
 * Where your screen shows your partner. News of them is always a moment old, so
 * while you lead them by the hand they are where that hand is.
 */
export function besideYou<T extends Body>(partner: T): T {
  const share = Math.min(1, (performance.now() - lead.since) / TAKES_MS)
  const held = lead.isHeld ? share : 1 - share
  if (held === 0) return partner
  const at = besideLeader(walker, lead.free)
  const speed = lead.isHeld ? mover.speed : partner.speed
  return {
    ...partner,
    x: partner.x + (at.x - partner.x) * held,
    z: partner.z + (at.z - partner.z) * held,
    turn: held > 0.5 ? walker.turn : partner.turn,
    speed,
  }
}
