const MINUTE_MS = 60_000

const toldSteps: Record<'relay' | 'Convex', Array<number>> = {
  relay: [],
  Convex: [],
}
export const carried = {
  isRelayed: false,
  isRelayReady: false,
  answeredAfterMs: null as number | null,
  count(by: keyof typeof toldSteps) {
    const now = performance.now()
    toldSteps[by] = [...toldSteps[by].filter((at) => at > now - MINUTE_MS), now]
  },
  says() {
    const inLastMinute = (by: keyof typeof toldSteps) =>
      toldSteps[by].filter((at) => at > performance.now() - MINUTE_MS).length
    return [
      `Your partner sees you over ${carried.isRelayed ? 'the relay, because Convex is late' : 'Convex'}`,
      `  Convex took ${carried.answeredAfterMs === null ? 'no step yet' : `${Math.round(carried.answeredAfterMs)} ms for your last step`}, the relay is ${carried.isRelayReady ? 'ready' : 'not connected'}`,
      `  steps told in the last minute: ${inLastMinute('relay')} to the relay, ${inLastMinute('Convex')} to Convex`,
    ].join('\n')
  },
}
