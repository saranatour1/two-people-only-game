import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const pose = v.union(
  v.literal("idle"),
  v.literal("walk"),
  v.literal("jump"),
  v.literal("punch"),
  v.literal("block"),
);
export const facing = v.union(v.literal(1), v.literal(-1));

export default defineSchema({
  // A person who has joined. `lastSeen` is refreshed while they are connected,
  // so a stale value means they disconnected and their seat can be taken.
  // The fighter fields are the latest pose sent by that person's browser.
  players: defineTable({
    name: v.string(),
    // Secret kept by the player's browser, so nobody else can act as them.
    token: v.string(),
    lastSeen: v.number(),
    x: v.number(),
    y: v.number(),
    facing,
    pose,
    lastPunchAt: v.number(),
  }),

  // One match. Seat A is the good guy, seat B the bad guy. Each seat is empty
  // until a player takes it.
  games: defineTable({
    playerA: v.optional(v.id("players")),
    playerB: v.optional(v.id("players")),
    status: v.union(
      v.literal("waiting"),
      v.literal("playing"),
      v.literal("finished"),
    ),
    hpA: v.number(),
    hpB: v.number(),
    winner: v.optional(v.union(v.literal("A"), v.literal("B"))),
  }).index("by_status", ["status"]),
});
