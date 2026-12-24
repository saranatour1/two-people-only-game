const GEARS = [
  { each: 22, up: 4.6, down: 0 },
  { each: 12, up: 7.6, down: 3.3 },
  { each: 7.6, up: Infinity, down: 6.2 },
]
export const IDLE_FIRINGS_PER_S = 37

export function gearFor(speed: number, gear: number) {
  if (speed > GEARS[gear].up) return gear + 1
  if (speed < GEARS[gear].down) return gear - 1
  return gear
}

export const turnsAt = (speed: number, gear: number) =>
  Math.max(
    IDLE_FIRINGS_PER_S + Math.min(speed, 1) * 12,
    speed * GEARS[gear].each,
  )
