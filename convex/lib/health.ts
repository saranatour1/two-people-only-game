export const MAX_HEALTH = 100
export const MAX_OFFENCES = 20

export type Offence = { kind: string; at: number }

export function healthAfter(health: number | undefined, change: number) {
  return Math.min(MAX_HEALTH, Math.max(0, (health ?? MAX_HEALTH) + change))
}

export function withOffence(
  offences: Array<Offence> | undefined,
  offence: Offence,
): Array<Offence> {
  return [...(offences ?? []), offence].slice(-MAX_OFFENCES)
}
