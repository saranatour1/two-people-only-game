const MINUTE_MS = 60_000

/** Steps you told in the last minute, and who took them. For `?stats`. */
const toldSteps: Record<'relay' | 'Convex', Array<number>> = {
  relay: [],
  Convex: [],
}
export const carried = {
  isRelayed: false,
  count(by: keyof typeof toldSteps) {
    const now = performance.now()
    toldSteps[by] = [...toldSteps[by].filter((at) => at > now - MINUTE_MS), now]
  },
  says() {
    const inLastMinute = (by: keyof typeof toldSteps) =>
      toldSteps[by].filter((at) => at > performance.now() - MINUTE_MS).length
    return [
      `Your partner sees you over ${carried.isRelayed ? 'the relay' : 'Convex'}`,
      `  steps told in the last minute: ${inLastMinute('relay')} to the relay, ${inLastMinute('Convex')} to Convex`,
    ].join('\n')
  },
}
