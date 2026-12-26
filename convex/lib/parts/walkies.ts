import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import {
  endsValidator,
  happeningValidator,
  howValidator,
  strangerValidator,
} from '../walkies.ts'
import type { home } from '../walkies.ts'
import { inOrder } from './lists.ts'
import { definePart } from './part.ts'

const user = { userId: v.id('users') }
const place = { x: v.number(), z: v.number(), turn: v.number() }

export const walkies = definePart<Infer<typeof home>>()({
  kinds: {
    walk: {
      ...user,
      code: v.string(),
      startedAt: v.number(),
      how: howValidator,
      pastEndings: v.array(endsValidator),
      metBismarckAt: v.optional(v.number()),
      lastStranger: v.optional(strangerValidator),
      carriedMs: v.optional(v.number()),
      carriedSince: v.optional(v.number()),
      x: v.optional(v.number()),
      z: v.optional(v.number()),
      movedAt: v.optional(v.number()),
    },
    happening: {
      code: v.string(),
      name: happeningValidator.fields.kind,
      happenedAt: v.number(),
      endsAt: v.number(),
      ...place,
      stranger: v.optional(strangerValidator),
      isLeadTight: v.optional(v.boolean()),
      tries: v.optional(v.number()),
      triedAt: v.optional(v.number()),
      ending: v.optional(endsValidator),
    },
    lostPet: {
      userId: v.optional(v.id('users')),
      code: v.string(),
      happenedAt: v.number(),
      endsAt: v.number(),
      fromX: v.number(),
      fromZ: v.number(),
      hideout: v.number(),
      nearX: v.number(),
      nearZ: v.number(),
      bolts: v.number(),
      witnesses: v.optional(v.array(v.string())),
      askedWitnesses: v.optional(v.array(v.string())),
      nextWitness: v.optional(v.string()),
    },
    slippedOut: { happenedAt: v.number() },
    pile: { ...place, happenedAt: v.number(), position: v.number() },
    moneyDugUp: { startedAt: v.number(), money: v.number() },
    stroll: {
      offeredByUserId: v.optional(v.id('users')),
      offeredAt: v.optional(v.number()),
      leadUserId: v.optional(v.id('users')),
      followUserId: v.optional(v.id('users')),
      handsHeldAt: v.optional(v.number()),
      easedAt: v.optional(v.number()),
    },
    coffeeBreak: {
      drinkerUserIds: v.array(v.id('users')),
      happenedAt: v.number(),
    },
  },
  toRows: ({ walk, lost, slippedAt, piles = [], stroll, dug }) => ({
    walk: walk && {
      userId: walk.by,
      code: walk.id,
      startedAt: walk.at,
      how: walk.how,
      pastEndings: walk.seen,
      metBismarckAt: walk.metAt,
      lastStranger: walk.with,
      carriedMs: walk.carried,
      carriedSince: walk.boxedAt,
      x: walk.last?.x,
      z: walk.last?.z,
      movedAt: walk.movedAt,
    },
    happening: walk?.now && {
      code: walk.now.id,
      name: walk.now.kind,
      happenedAt: walk.now.at,
      endsAt: walk.now.until,
      x: walk.now.x,
      z: walk.now.z,
      turn: walk.now.turn,
      stranger: walk.now.who,
      isLeadTight: walk.now.tight,
      tries: walk.now.tries,
      triedAt: walk.now.triedAt,
      ending: walk.now.ends,
    },
    lostPet: lost && {
      userId: lost.by,
      code: lost.id,
      happenedAt: lost.at,
      endsAt: lost.until,
      fromX: lost.from.x,
      fromZ: lost.from.z,
      hideout: lost.hideout,
      nearX: lost.near.x,
      nearZ: lost.near.z,
      bolts: lost.bolts,
      witnesses: lost.trail?.saw,
      askedWitnesses: lost.trail?.told,
      nextWitness: lost.trail?.next,
    },
    slippedOut: slippedAt === undefined ? undefined : { happenedAt: slippedAt },
    pile: piles.map(({ x, z, turn, at }, position) => ({
      x,
      z,
      turn,
      happenedAt: at,
      position,
    })),
    moneyDugUp: dug && { startedAt: dug.from, money: dug.money },
    stroll: {
      offeredByUserId: stroll?.offer?.by,
      offeredAt: stroll?.offer?.at,
      leadUserId: stroll?.hands?.lead,
      followUserId: stroll?.hands?.follow,
      handsHeldAt: stroll?.hands?.at,
      easedAt: stroll?.easedAt,
    },
    coffeeBreak: stroll?.coffee && {
      drinkerUserIds: stroll.coffee.cups,
      happenedAt: stroll.coffee.at,
    },
  }),
  fromRows: ({
    walk: [walk],
    happening: [now],
    lostPet: [lost],
    slippedOut: [slipped],
    pile: petPile,
    moneyDugUp: [dug],
    stroll: [stroll],
    coffeeBreak: [coffee],
  }) => ({
    walk: walk && {
      id: walk.code,
      by: walk.userId,
      at: walk.startedAt,
      how: walk.how,
      now: now && {
        id: now.code,
        kind: now.name,
        at: now.happenedAt,
        until: now.endsAt,
        x: now.x,
        z: now.z,
        turn: now.turn,
        who: now.stranger,
        tight: now.isLeadTight,
        tries: now.tries,
        triedAt: now.triedAt,
        ends: now.ending,
      },
      seen: walk.pastEndings,
      metAt: walk.metBismarckAt,
      with: walk.lastStranger,
      carried: walk.carriedMs,
      boxedAt: walk.carriedSince,
      last:
        walk.x === undefined || walk.z === undefined
          ? undefined
          : { x: walk.x, z: walk.z },
      movedAt: walk.movedAt,
    },
    lost: lost && {
      id: lost.code,
      by: lost.userId,
      at: lost.happenedAt,
      until: lost.endsAt,
      from: { x: lost.fromX, z: lost.fromZ },
      hideout: lost.hideout,
      near: { x: lost.nearX, z: lost.nearZ },
      bolts: lost.bolts,
      trail: lost.witnesses && {
        saw: lost.witnesses,
        told: lost.askedWitnesses ?? [],
        next: lost.nextWitness,
      },
    },
    slippedAt: slipped?.happenedAt,
    piles: inOrder(petPile).map(({ x, z, turn, happenedAt }) => ({
      x,
      z,
      turn,
      at: happenedAt,
    })),
    stroll: {
      offer:
        stroll?.offeredByUserId === undefined
          ? undefined
          : { by: stroll.offeredByUserId, at: stroll.offeredAt ?? 0 },
      hands:
        stroll?.leadUserId === undefined || stroll.followUserId === undefined
          ? undefined
          : {
              lead: stroll.leadUserId,
              follow: stroll.followUserId,
              at: stroll.handsHeldAt ?? 0,
            },
      easedAt: stroll?.easedAt,
      coffee: coffee && {
        at: coffee.happenedAt,
        cups: coffee.drinkerUserIds,
      },
    },
    dug: dug && { from: dug.startedAt, money: dug.money },
  }),
})
