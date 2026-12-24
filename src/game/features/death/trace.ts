export const BEAT_S = 60 / 58

const BUMPS = [
  { at: 0.16, wide: 0.03, high: 0.12 },
  { at: 0.265, wide: 0.009, high: -0.12 },
  { at: 0.3, wide: 0.012, high: 1 },
  { at: 0.335, wide: 0.011, high: -0.26 },
  { at: 0.55, wide: 0.045, high: 0.2 },
]

export function traceAt(time: number) {
  const part = (time / BEAT_S) % 1
  return BUMPS.reduce(
    (sum, { at, wide, high }) =>
      sum + high * Math.exp(-(((part - at) / wide) ** 2) / 2),
    0,
  )
}
