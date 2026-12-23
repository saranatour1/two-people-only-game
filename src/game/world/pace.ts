/** Seconds between two pictures of something that hardly moves. */
export const LAZY = 1 / 30
/** Screens are never exactly on time, and one frame more would be too late. */
const EARLY = 0.004

/** Whether something that is `since` seconds old has to be drawn again. */
export const isDue = (since: number, every: number) => since >= every - EARLY
