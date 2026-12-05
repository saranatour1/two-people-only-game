import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  // A person who has joined. `lastSeen` is refreshed while they are connected,
  // so a stale value means they disconnected and their seat can be taken.
  players: defineTable({
    name: v.string(),
    lastSeen: v.number(),
  }),

  // One match. Each seat is empty until a player takes it.
  games: defineTable({
    playerA: v.optional(v.id("players")),
    playerB: v.optional(v.id("players")),
    status: v.union(
      v.literal("waiting"),
      v.literal("playing"),
      v.literal("finished"),
    ),
    // The game rules aren't defined yet, so the state shape is left open.
    state: v.optional(v.any()),
  }).index("by_status", ["status"]),
});
