const REMEMBERS_MS = 80

/** How fast a hand moves, from where it has been in the last moment. */
export function createHand() {
  let been: Array<{ time: number; x: number; y: number }> = []
  const recent = (now: number) =>
    been.filter(({ time }) => now - time <= REMEMBERS_MS)
  return {
    moved(x: number, y: number) {
      const time = performance.now()
      been = [...recent(time), { time, x, y }]
    },
    /** In pixels a second. Nothing for a hand that held still. */
    speed() {
      const all = recent(performance.now())
      const from = all.at(0)
      const to = all.at(-1)
      if (!from || !to || to.time <= from.time) return { x: 0, y: 0 }
      const seconds = (to.time - from.time) / 1000
      return { x: (to.x - from.x) / seconds, y: (to.y - from.y) / seconds }
    },
  }
}
