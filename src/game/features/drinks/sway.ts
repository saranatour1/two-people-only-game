/** How somebody drunk moves. `share` is how drunk they are, from 0 to 1. */

/** What is left of your pace when you are as drunk as it gets. */
const SLOWEST_PACE_SHARE = 0.45
/** How far off the way they go at most, in radians. */
const MAX_STRAY_ANGLE = 0.75
/** How much of that your face turns along, so that the view stays calm. */
export const FACE_TURNS_SHARE = 0.2
/** How far a body leans aside and ahead, in radians. */
const MAX_LEAN_ANGLES = { roll: 0.17, pitch: 0.09 }
/** The same for the picture, which has to stay mild. */
const MAX_PICTURE_TILT = 0.03

/** Two waves of different lengths, so that nobody can tell what comes next. */
const waves = (time: number, one: number, other: number) =>
  Math.sin(time * one) * 0.65 + Math.sin(time * other + 2) * 0.35

/** How fast they still are, as a part of their usual pace. */
export const slowed = (share: number) => 1 - (1 - SLOWEST_PACE_SHARE) * share

/** How far aside they go from where they want to go, in radians. */
export const strayAt = (time: number, share: number) =>
  share * MAX_STRAY_ANGLE * waves(time, 1.4, 2.7)

/** How their body leans while they walk or stand. */
export const leanAt = (time: number, share: number) => ({
  roll: share * MAX_LEAN_ANGLES.roll * waves(time, 1.7, 2.9),
  pitch: share * MAX_LEAN_ANGLES.pitch * waves(time + 5, 1.3, 2.3),
})

/** How far the picture tilts for whoever is drunk. */
export const tiltAt = (time: number, share: number) =>
  share * MAX_PICTURE_TILT * waves(time, 0.8, 1.3)
