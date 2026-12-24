const MINUTE = 60_000

/** Steps you told in the last minute, and who took them. For `?stats`. */
const told: Record<'relay' | 'Convex', Array<number>> = {
  relay: [],
  Convex: [],
}
export const carried = {
  isRelayed: false,
  count(by: keyof typeof told) {
    const now = performance.now()
    told[by] = [...told[by].filter((at) => at > now - MINUTE), now]
  },
  says() {
    const inLastMinute = (by: keyof typeof told) =>
      told[by].filter((at) => at > performance.now() - MINUTE).length
    return [
      `Your partner sees you over ${carried.isRelayed ? 'the relay' : 'Convex'}`,
      `  steps told in the last minute: ${inLastMinute('relay')} to the relay, ${inLastMinute('Convex')} to Convex`,
    ].join('\n')
  },
}
