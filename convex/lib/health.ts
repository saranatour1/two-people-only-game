export const MAX_HEALTH = 100
/** Older offences are forgotten, so the list never grows without end. */
export const MAX_OFFENCES = 20

export type Offence = { kind: string; at: number }

/** Health after a change, always from 0 to 100. Nothing stored means healthy. */
export function healthAfter(health: number | undefined, change: number) {
  return Math.min(MAX_HEALTH, Math.max(0, (health ?? MAX_HEALTH) + change))
}

export function withOffence(
  offences: Array<Offence> | undefined,
  offence: Offence,
): Array<Offence> {
  return [...(offences ?? []), offence].slice(-MAX_OFFENCES)
}
