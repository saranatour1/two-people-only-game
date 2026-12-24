/** How somebody drunk moves. `share` is how drunk they are, from 0 to 1. */

/** What is left of your pace when you are as drunk as it gets. */
const SLOWEST = 0.45
/** How far off the way they go at most, in radians. */
const STRAYS = 0.75
/** How much of that your face turns along, so that the view stays calm. */
export const LOOKS_ALONG = 0.2
/** How far a body leans aside and ahead, in radians. */
const LEANS = { roll: 0.17, pitch: 0.09 }
/** The same for the picture, which has to stay mild. */
const TILTS = 0.03

/** Two waves of different lengths, so that nobody can tell what comes next. */
const waves = (time: number, one: number, other: number) =>
  Math.sin(time * one) * 0.65 + Math.sin(time * other + 2) * 0.35

/** How fast they still are, as a part of their usual pace. */
export const slowed = (share: number) => 1 - (1 - SLOWEST) * share

/** How far aside they go from where they want to go, in radians. */
export const strayAt = (time: number, share: number) =>
  share * STRAYS * waves(time, 1.4, 2.7)

/** How their body leans while they walk or stand. */
export const leanAt = (time: number, share: number) => ({
  roll: share * LEANS.roll * waves(time, 1.7, 2.9),
  pitch: share * LEANS.pitch * waves(time + 5, 1.3, 2.3),
})

/** How far the picture tilts for whoever is drunk. */
export const tiltAt = (time: number, share: number) =>
  share * TILTS * waves(time, 0.8, 1.3)
