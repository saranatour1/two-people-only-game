const SLOWEST_PACE_SHARE = 0.45
const MAX_STRAY_ANGLE = 0.75
export const FACE_TURNS_SHARE = 0.2
const MAX_LEAN_ANGLES = { roll: 0.17, pitch: 0.09 }
const MAX_PICTURE_TILT = 0.03

const waves = (time: number, one: number, other: number) =>
  Math.sin(time * one) * 0.65 + Math.sin(time * other + 2) * 0.35

export const slowed = (share: number) => 1 - (1 - SLOWEST_PACE_SHARE) * share

export const strayAt = (time: number, share: number) =>
  share * MAX_STRAY_ANGLE * waves(time, 1.4, 2.7)

export const leanAt = (time: number, share: number) => ({
  roll: share * MAX_LEAN_ANGLES.roll * waves(time, 1.7, 2.9),
  pitch: share * MAX_LEAN_ANGLES.pitch * waves(time + 5, 1.3, 2.3),
})

export const tiltAt = (time: number, share: number) =>
  share * MAX_PICTURE_TILT * waves(time, 0.8, 1.3)
