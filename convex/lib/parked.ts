const PARKED = ['forum'] as const
export type Parked = (typeof PARKED)[number]

export const isParked = (feature: string): feature is Parked =>
  PARKED.some((name) => name === feature)
