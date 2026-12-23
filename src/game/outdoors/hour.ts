/** What the shaders in town know about the hour and the weather. The sky keeps it up to date. */

/** 0 by day and 1 at night. */
export const night = { value: 0 }
/** How many homes have a lamp on, from 0 to 1. */
export const awake = { value: 0 }

/** How white the town is, how wet, and how grey the sky, each from 0 to 1. */
export const lying = { value: 0 }
export const wet = { value: 0 }
export const clouds = { value: 0 }
/** 1 while the trees have no leaves. */
export const bare = { value: 0 }
