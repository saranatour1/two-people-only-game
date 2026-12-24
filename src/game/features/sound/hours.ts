export function birdsAt(hour: number, { cold = false, rain = 0 } = {}) {
  if (hour < 4.5 || hour > 21.3) return 0
  if (cold) return 1.5
  if (rain > 0.3) return 1
  if (hour < 8) return 13
  if (hour < 19) return 4
  return 8
}

export const cricketsAt = (hour: number) => {
  const since = (hour - 21 + 24) % 24
  if (since > 8) return 0
  return Math.min(1, since, 8 - since)
}

export const owlsAt = (hour: number) => (hour > 22 || hour < 4.5 ? 0.8 : 0)

export function strokesBetween(before: number, now: number) {
  const hour = Math.floor(now)
  if (hour === Math.floor(before) || hour < 7 || hour > 21) return 0
  return ((hour + 11) % 12) + 1
}
