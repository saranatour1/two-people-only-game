import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { facing, pose } from "./schema";
import {
  BLOCKED_DAMAGE,
  MAX_HP,
  MAX_JUMP,
  MAX_NAME_LENGTH,
  MAX_X,
  MIN_X,
  PUNCH_COOLDOWN_MS,
  PUNCH_DAMAGE,
  PUNCH_HEIGHT,
  PUNCH_REACH,
  SPAWN,
  STALE_MS,
  type Seat,
} from "./rules";

const SEATS: Seat[] = ["A", "B"];
const seatField = { A: "playerA", B: "playerB" } as const;
const hpField = { A: "hpA", B: "hpB" } as const;
const otherSeat = (seat: Seat): Seat => (seat === "A" ? "B" : "A");
const clamp = (n: number, min: number, max: number) =>
  Math.min(max, Math.max(min, n));

const playerArgs = { playerId: v.id("players"), token: v.string() };

/** The arena always shows the most recent game. */
async function currentGame(ctx: QueryCtx) {
  return await ctx.db.query("games").order("desc").first();
}

async function requirePlayer(
  ctx: MutationCtx,
  playerId: Id<"players">,
  token: string,
) {
  const player = await ctx.db.get(playerId);
  if (!player || player.token !== token) {
    throw new ConvexError("Unknown player. Reload the page to join again.");
  }
  return player;
}

function seatOf(game: Doc<"games">, playerId: Id<"players">): Seat | null {
  if (game.playerA === playerId) return "A";
  if (game.playerB === playerId) return "B";
  return null;
}

function isPresent(player: Doc<"players"> | null, now: number) {
  return player !== null && now - player.lastSeen <= STALE_MS;
}

/** The players in a game's seats who are still connected. */
async function presentSeats(ctx: MutationCtx, game: Doc<"games"> | null) {
  const now = Date.now();
  const seats: Partial<Record<Seat, Id<"players">>> = {};
  for (const seat of SEATS) {
    const id = game?.[seatField[seat]];
    if (id && isPresent(await ctx.db.get(id), now)) seats[seat] = id;
  }
  return seats;
}

async function sendToSpawn(ctx: MutationCtx, seats: Partial<Record<Seat, Id<"players">>>) {
  for (const seat of SEATS) {
    const id = seats[seat];
    if (id) {
      await ctx.db.patch(id, {
        x: SPAWN[seat].x,
        y: 0,
        facing: SPAWN[seat].facing,
        pose: "idle",
      });
    }
  }
}

/** Start a new game with whoever is in the seats, at full health. */
async function startGame(ctx: MutationCtx, seats: Partial<Record<Seat, Id<"players">>>) {
  await sendToSpawn(ctx, seats);
  await ctx.db.insert("games", {
    playerA: seats.A,
    playerB: seats.B,
    status: seats.A && seats.B ? "playing" : "waiting",
    hpA: MAX_HP,
    hpB: MAX_HP,
  });
}

export const arena = query({
  args: {},
  handler: async (ctx) => {
    const game = await currentGame(ctx);
    if (!game) return null;
    const fighter = async (id: Id<"players"> | undefined) => {
      const p = id ? await ctx.db.get(id) : null;
      if (!p) return null;
      // Everything except the player's secret token.
      return {
        id: p._id,
        name: p.name,
        lastSeen: p.lastSeen,
        x: p.x,
        y: p.y,
        facing: p.facing,
        pose: p.pose,
        lastPunchAt: p.lastPunchAt,
      };
    };
    return {
      id: game._id,
      status: game.status,
      hpA: game.hpA,
      hpB: game.hpB,
      winner: game.winner ?? null,
      A: await fighter(game.playerA),
      B: await fighter(game.playerB),
    };
  },
});

/** Take a free seat. A seat is free if it's empty or its player disconnected. */
export const join = mutation({
  args: {
    name: v.string(),
    playerId: v.optional(v.id("players")),
    token: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const name = args.name.trim().slice(0, MAX_NAME_LENGTH);
    if (!name) throw new ConvexError("Enter your name first.");

    // Reuse this browser's player if it has one, otherwise make a new one.
    const existing = args.playerId ? await ctx.db.get(args.playerId) : null;
    let playerId: Id<"players">;
    let token: string;
    if (existing && existing.token === args.token) {
      playerId = existing._id;
      token = existing.token;
      await ctx.db.patch(playerId, { name, lastSeen: now });
    } else {
      token = crypto.randomUUID();
      playerId = await ctx.db.insert("players", {
        name,
        token,
        lastSeen: now,
        x: SPAWN.A.x,
        y: 0,
        facing: 1,
        pose: "idle",
        lastPunchAt: 0,
      });
    }

    const game = await currentGame(ctx);
    if (game && seatOf(game, playerId)) return { playerId, token };

    const seats = await presentSeats(ctx, game);
    const free = SEATS.filter((seat) => !seats[seat]);
    if (free.length === 0) {
      throw new ConvexError(
        "Both seats are taken. A seat opens when a fighter leaves.",
      );
    }
    // The first person in gets a random role.
    const seat =
      free.length === 2 ? (Math.random() < 0.5 ? "A" : "B") : free[0];
    seats[seat] = playerId;

    if (game?.status === "waiting") {
      await sendToSpawn(ctx, seats);
      await ctx.db.patch(game._id, {
        playerA: seats.A,
        playerB: seats.B,
        status: seats.A && seats.B ? "playing" : "waiting",
        hpA: MAX_HP,
        hpB: MAX_HP,
      });
    } else {
      // Someone took over a seat mid-fight or after it ended: new round.
      await startGame(ctx, seats);
    }
    return { playerId, token };
  },
});

/** Give up your seat. A fight in progress goes back to waiting. */
export const leave = mutation({
  args: playerArgs,
  handler: async (ctx, { playerId, token }) => {
    await requirePlayer(ctx, playerId, token);
    const game = await currentGame(ctx);
    const seat = game && seatOf(game, playerId);
    if (!game || !seat) return;
    await ctx.db.patch(game._id, {
      [seatField[seat]]: undefined,
      ...(game.status === "playing"
        ? { status: "waiting" as const, hpA: MAX_HP, hpB: MAX_HP }
        : {}),
    });
  },
});

/**
 * Keeps a player's seat while their page is open. Anyone can call it without
 * a player to learn the server's clock, which decides who has disconnected.
 */
export const heartbeat = mutation({
  args: {
    playerId: v.optional(v.id("players")),
    token: v.optional(v.string()),
  },
  handler: async (ctx, { playerId, token }) => {
    const now = Date.now();
    const player = playerId ? await ctx.db.get(playerId) : null;
    const known = player !== null && player.token === token;
    if (known) await ctx.db.patch(player._id, { lastSeen: now });
    return { now, known };
  },
});

/** The player's browser reports where its fighter is. */
export const move = mutation({
  args: { ...playerArgs, x: v.number(), y: v.number(), facing, pose },
  handler: async (ctx, { playerId, token, ...fighter }) => {
    await requirePlayer(ctx, playerId, token);
    await ctx.db.patch(playerId, {
      x: clamp(fighter.x, MIN_X, MAX_X),
      y: clamp(fighter.y, 0, MAX_JUMP),
      facing: fighter.facing,
      pose: fighter.pose,
      lastSeen: Date.now(),
    });
  },
});

/** Throw a punch. The server decides whether it lands, using the latest poses. */
export const punch = mutation({
  args: playerArgs,
  handler: async (ctx, { playerId, token }) => {
    const now = Date.now();
    const attacker = await requirePlayer(ctx, playerId, token);
    const game = await currentGame(ctx);
    const seat = game && seatOf(game, playerId);
    if (!game || !seat || game.status !== "playing") return { hit: false };
    if (now - attacker.lastPunchAt < PUNCH_COOLDOWN_MS) return { hit: false };
    await ctx.db.patch(playerId, { lastPunchAt: now, lastSeen: now });

    const target = otherSeat(seat);
    const defenderId = game[seatField[target]];
    const defender = defenderId ? await ctx.db.get(defenderId) : null;
    if (!defender || !isPresent(defender, now)) return { hit: false };

    const dx = defender.x - attacker.x;
    const facesDefender = dx === 0 || Math.sign(dx) === attacker.facing;
    const inReach =
      Math.abs(dx) <= PUNCH_REACH &&
      Math.abs(defender.y - attacker.y) <= PUNCH_HEIGHT;
    if (!facesDefender || !inReach) return { hit: false };

    // Blocking only works while facing the attacker.
    const blocked =
      defender.pose === "block" && (dx === 0 || defender.facing === -attacker.facing);
    const hp = Math.max(
      0,
      game[hpField[target]] - (blocked ? BLOCKED_DAMAGE : PUNCH_DAMAGE),
    );
    await ctx.db.patch(game._id, {
      [hpField[target]]: hp,
      ...(hp === 0 ? { status: "finished" as const, winner: seat } : {}),
    });
    return { hit: true, blocked };
  },
});

/** Either fighter can start a new round once the fight is over. */
export const rematch = mutation({
  args: playerArgs,
  handler: async (ctx, { playerId, token }) => {
    await requirePlayer(ctx, playerId, token);
    await ctx.db.patch(playerId, { lastSeen: Date.now() });
    const game = await currentGame(ctx);
    if (!game || game.status !== "finished") return;
    if (!seatOf(game, playerId)) {
      throw new ConvexError("Only the two fighters can start a rematch.");
    }
    await startGame(ctx, await presentSeats(ctx, game));
  },
});
