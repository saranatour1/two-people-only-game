const PARKED: ReadonlyArray<string> = []

export const isParked = (feature: string) => PARKED.includes(feature)
