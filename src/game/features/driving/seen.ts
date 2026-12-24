import type { Parking as Pose } from '../../../../convex/lib/driving'

/**
 * How long a car stays where it was last driven to, in milliseconds, until the
 * place where the server says it is parked counts. That one comes in later.
 */
const PARKED_SPOT_COUNTS_AFTER_MS = 2_000
/** Metres: further off than any late news explains, so it was put there. */
const JUMPS_FROM_M = 6
/**
 * How quickly it corrects itself, for every second. It rolls on by its own
 * speed in between, so that a hiccup on the line does not show as one.
 */
const CORRECTION_SPEED = 8
const TURN_PACE = 14

const turnTo = (from: number, to: number) =>
  Math.atan2(Math.sin(to - from), Math.cos(to - from))

/** The car as long as you do not drive it yourself. Times are in milliseconds. */
export function newSeen(start: Pose) {
  let parked = start
  let car = { ...start, speed: 0 }
  let way = { x: 0, z: 0 }
  let seenAt = -Infinity
  let drivenAt = -Infinity

  function stand({ x, z, turn }: Pose) {
    car = { x, z, turn, speed: 0 }
    way = { x: 0, z: 0 }
    return car
  }

  return {
    /** Where the server says it stands. */
    park(pose: Pose) {
      parked = pose
    },
    /** Where you have just driven it. */
    put(pose: Pose, now: number) {
      stand(pose)
      seenAt = drivenAt = now
    },
    /**
     * Where it is and how fast it goes. `driven` is where your partner has it
     * right now, or null. The same for everybody who asks in one frame.
     */
    at(now: number, driven: () => Pose | null): Pose & { speed: number } {
      if (now === seenAt) return car
      const seconds = Math.min(0.1, (now - seenAt) / 1_000)
      seenAt = now
      const spot = driven()
      if (!spot)
        return stand(
          now - drivenAt > PARKED_SPOT_COUNTS_AFTER_MS ? parked : car,
        )
      const wasDriven = now - drivenAt < 500
      drivenAt = now
      const off = {
        x: spot.x - car.x - way.x * seconds,
        z: spot.z - car.z - way.z * seconds,
      }
      if (!wasDriven || Math.hypot(off.x, off.z) > JUMPS_FROM_M)
        return stand(spot)
      // A spring without a swing, that knows how fast it should be going.
      const share = 1 - Math.exp(-2 * CORRECTION_SPEED * seconds)
      const push = CORRECTION_SPEED * share * 0.5
      const next = {
        x: car.x + way.x * seconds + off.x * share,
        z: car.z + way.z * seconds + off.z * share,
        turn:
          car.turn +
          turnTo(car.turn, spot.turn) * (1 - Math.exp(-TURN_PACE * seconds)),
      }
      way = { x: way.x + off.x * push, z: way.z + off.z * push }
      const speed = way.x * Math.sin(next.turn) + way.z * Math.cos(next.turn)
      car = { ...next, speed }
      return car
    },
  }
}
