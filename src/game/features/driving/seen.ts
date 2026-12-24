import type { Parking as Pose } from '../../../../convex/lib/driving'

const PARKED_SPOT_COUNTS_AFTER_MS = 2_000
const JUMPS_FROM_M = 6
const CORRECTION_SPEED = 8
const TURN_PACE = 14

const turnTo = (from: number, to: number) =>
  Math.atan2(Math.sin(to - from), Math.cos(to - from))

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
    park(pose: Pose) {
      parked = pose
    },
    put(pose: Pose, now: number) {
      stand(pose)
      seenAt = drivenAt = now
    },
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
