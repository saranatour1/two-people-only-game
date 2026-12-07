// Game rules shared by the Convex functions and the browser.

/** The arena's coordinate space. The canvas scales it to fit the screen. */
export const ARENA_WIDTH = 960;
export const ARENA_HEIGHT = 540;
/** Screen y of the floor. A fighter's `y` is their height above it. */
export const GROUND_Y = 470;

export const MIN_X = 50;
export const MAX_X = ARENA_WIDTH - 50;
export const MAX_JUMP = 320;

export const MAX_HP = 100;
export const PUNCH_DAMAGE = 10;
export const BLOCKED_DAMAGE = 2;
/** How far a punch reaches, measured between the two fighters' centers. */
export const PUNCH_REACH = 110;
/** Fighters this far apart vertically can't hit each other, so jumping dodges. */
export const PUNCH_HEIGHT = 80;
export const PUNCH_COOLDOWN_MS = 350;

/** A player who hasn't been heard from for this long has left their seat. */
export const STALE_MS = 10_000;
export const HEARTBEAT_MS = 3_000;

export const MAX_NAME_LENGTH = 20;

export type Seat = "A" | "B";
export type Pose = "idle" | "walk" | "jump" | "punch" | "block";
export type Facing = 1 | -1;

/** Seat A is always the good guy and seat B the bad guy. */
export const ROLE: Record<Seat, string> = { A: "good guy", B: "bad guy" };

export const SPAWN: Record<Seat, { x: number; facing: Facing }> = {
  A: { x: 260, facing: 1 },
  B: { x: 700, facing: -1 },
};
