import { defineSchema, defineTable } from 'convex/server'
import { v } from 'convex/values'
import * as air from './lib/air'
import * as anger from './lib/anger'
import { boxValidator } from './lib/box'
import * as bath from './lib/bath'
import * as care from './lib/care'
import { clockValidator } from './lib/clock'
import * as death from './lib/death'
import * as doner from './lib/doner'
import * as drinks from './lib/drinks'
import * as driving from './lib/driving'
import * as family from './lib/family'
import * as favourite from './lib/favourite'
import * as fishing from './lib/fishing'
import * as forum from './lib/forum'
import * as heidepark from './lib/heidepark'
import * as insurance from './lib/insurance'
import { storedLookValidator } from './lib/look'
import * as museum from './lib/museum'
import * as kitchen from './lib/kitchen'
import * as milestones from './lib/milestones'
import * as obsessions from './lib/obsessions'
import * as benefits from './lib/benefits'
import * as offices from './lib/offices'
import * as people from './lib/people'
import * as police from './lib/police'
import * as rental from './lib/rental'
import * as post from './lib/post'
import * as settle from './lib/settle'
import * as sleep from './lib/sleep'
import * as store from './lib/store'
import * as tax from './lib/tax'
import * as tiergarten from './lib/tiergarten'
import * as trash from './lib/trash'
import * as trouble from './lib/trouble'
import * as visits from './lib/visits'
import * as walkies from './lib/walkies'

// The files above hold only rules and validators. They must not import this file,
// lib/players.ts, lib/residents.ts or lib/features.ts, or something loads before
// it is ready. Helpers that need `ctx` belong in convex/<name>.ts.

export const needValidator = v.object({ level: v.number(), at: v.number() })

export const speciesValidator = v.union(
  v.literal('cat'),
  v.literal('dog'),
  v.literal('bird'),
  v.literal('fish'),
)

/** What the pet did last, so both players' screens can play the same scene. */
export const reactionValidator = v.object({
  kind: v.union(
    v.literal('loved'),
    v.literal('ate'),
    v.literal('refused'),
    v.literal('played'),
    v.literal('box'),
  ),
  itemId: v.string(),
  /** It played with a toy that stands in the flat already, and not on the rug. */
  atToys: v.optional(v.boolean()),
  at: v.number(),
})

/** One thing that was ordered. All that comes in the same box has the same id. */
export const deliveryValidator = v.object({
  id: v.string(),
  itemId: v.string(),
  arrivesAt: v.number(),
})

export const shiftValidator = v.object({
  name: v.string(),
  pay: v.number(),
  // Before tax. Missing in shifts from before there were tax returns.
  gross: v.optional(v.number()),
  endsAt: v.number(),
  // The last thing that happened there and got an answer. See lib/moments.ts.
  answered: v.optional(v.number()),
})

/** Where a player stands and what they hold, so their partner can see them. */
/** Which way a player goes, a second, and when that was by their own clock. */
export const goingValidator = v.object({
  at: v.number(),
  x: v.number(),
  z: v.number(),
  turn: v.number(),
})

export const spotValidator = v.object({
  place: v.union(
    v.literal('flat'),
    // Somebody else's flat, see visits.ts.
    v.literal('visit'),
    v.literal('stairs'),
    v.literal('town'),
    v.literal('jail'),
    v.literal('store'),
    v.literal('permit-office'),
    v.literal('work-office'),
    v.literal('museum'),
    v.literal('museum-up'),
    v.literal('museum-top'),
  ),
  x: v.number(),
  z: v.number(),
  turn: v.number(),
  carrying: v.union(v.null(), v.string()),
  // A move, such as "wave". The count goes up each time one starts, so that the
  // same move twice in a row plays twice. The game skips moves it does not know.
  gesture: v.optional(v.object({ id: v.string(), count: v.number() })),
})

export const bellValidator = v.object({ fromFlat: v.number(), at: v.number() })

export const offenceValidator = v.object({ kind: v.string(), at: v.number() })

/** What a flat stores about a player. Nothing stored means healthy and free. */
export const playerValidator = v.object({
  deadUntil: v.optional(v.number()),
  hospitalUntil: v.optional(v.number()),
  // Since when they have been lying on the floor, until somebody clears it.
  downAt: v.optional(v.number()),
  jailUntil: v.optional(v.number()),
  // A copy of the end of users.shift, for queries that must not read users.
  shiftEndsAt: v.optional(v.number()),
  asleepSince: v.optional(v.number()),
  health: v.optional(v.number()),
  offences: v.optional(v.array(offenceValidator)),
})

export const petPlaceValidator = v.union(
  v.object({ at: v.literal('flat') }),
  v.object({ at: v.literal('lap'), userId: v.id('users') }),
  v.object({ at: v.literal('out'), userId: v.id('users') }),
  v.object({ at: v.literal('lost') }),
  v.object({ at: v.literal('grandma') }),
)

export default defineSchema({
  users: defineTable({
    // Empty until the player opens or joins a house.
    name: v.optional(v.string()),
    householdId: v.optional(v.id('households')),
    shift: v.optional(shiftValidator),
    // Old: both are in `whereabouts` now, and leave here at the next check-in.
    spot: v.optional(spotValidator),
    seenUntil: v.optional(v.number()),
    // Missing until the player opens the wardrobe. See lib/look.ts.
    look: v.optional(storedLookValidator),
    // True while a browser keeps checking in. See presence.ts.
    online: v.optional(v.boolean()),
    // What moving out does not undo. Waits here until the next flat.
    keeps: v.optional(
      v.object({
        deadUntil: v.optional(v.number()),
        jailUntil: v.optional(v.number()),
        offences: v.optional(v.array(offenceValidator)),
        air: v.optional(air.keeps),
        anger: v.optional(anger.keeps),
        care: v.optional(care.keeps),
        death: v.optional(death.keeps),
        doner: v.optional(doner.keeps),
        drinks: v.optional(drinks.keeps),
        family: v.optional(family.keeps),
        favourite: v.optional(favourite.keeps),
        fishing: v.optional(fishing.keeps),
        forum: v.optional(forum.keeps),
        museum: v.optional(museum.keeps),
        insurance: v.optional(insurance.keeps),
        milestones: v.optional(milestones.keeps),
        obsessions: v.optional(obsessions.keeps),
        benefits: v.optional(benefits.keeps),
        offices: v.optional(offices.keeps),
        people: v.optional(people.keeps),
        police: v.optional(police.keeps),
        sleep: v.optional(sleep.keeps),
        tax: v.optional(tax.keeps),
        tiergarten: v.optional(tiergarten.keeps),
        trash: v.optional(trash.keeps),
        trouble: v.optional(trouble.keeps),
        walkies: v.optional(walkies.keeps),
      }),
    ),
  }).index('by_householdId', ['householdId']),

  // What changes all the time. Apart from `users`, because every query that reads
  // a row runs again whenever that row changes. Each player has two rows here,
  // one with `spot` and one with `seenUntil`, see lib/whereabouts.ts.
  whereabouts: defineTable({
    userId: v.id('users'),
    spot: v.optional(spotValidator),
    // Missing from pages that tell every step instead.
    going: v.optional(goingValidator),
    seenUntil: v.optional(v.number()),
    // When the server looks whether they are still here. Next to `seenUntil`.
    looksAt: v.optional(v.number()),
    // A copy of where they live, so that neighbours are found without reading
    // any flat. In both rows, and missing until the flat has an address.
    home: v.optional(v.object({ building: v.number(), flat: v.number() })),
  })
    .index('by_userId_and_place', ['userId', 'spot.place'])
    .index('by_building_and_place', [
      'home.building',
      'spot.place',
      'home.flat',
    ]),

  households: defineTable({
    joinCode: v.string(),
    species: speciesValidator,
    petName: v.string(),
    // One of PET_LOOKS. Empty in flats from before there was a choice.
    look: v.optional(v.string()),
    wallet: v.number(),
    wasted: v.number(),
    needs: v.object({ food: needValidator, fun: needValidator }),
    // Secret. Never return this from a public query.
    tastes: v.object({
      lovedFood: v.string(),
      okayFoods: v.array(v.string()),
      lovedToy: v.string(),
    }),
    // Item ids the players have already tried and seen a reaction to.
    learned: v.array(v.string()),
    inventory: v.record(v.string(), v.number()),
    boxes: v.number(),
    // The open one that the pet sits in. See lib/box.ts.
    floorBox: v.optional(boxValidator),
    deliveries: v.array(deliveryValidator),
    lastReaction: v.optional(reactionValidator),
    // Copied from users, so that the flat can be shown without reading users.
    residents: v.optional(v.array(v.id('users'))),
    lit: v.optional(v.boolean()),
    building: v.optional(v.number()),
    flat: v.optional(v.number()),
    // The last ring from a neighbour, and the last ring this flat sent.
    bell: v.optional(bellValidator),
    rangAt: v.optional(v.number()),
    // A cardboard box a neighbour left on the doormat.
    mat: v.optional(v.object({ fromFlat: v.number() })),
    // Change it with patchPlayer in lib/players.ts, never directly.
    players: v.optional(v.record(v.id('users'), playerValidator)),
    // In the flat when missing. See lib/pet.ts.
    petAt: v.optional(petPlaceValidator),
    // The time in the game, which only goes on while somebody plays.
    clock: v.optional(clockValidator),
    // When something may happen next. See events.ts.
    nextEventAt: v.optional(v.number()),
    // Each feature describes its own part in lib/.
    air: v.optional(air.home),
    anger: v.optional(anger.home),
    bath: v.optional(bath.home),
    care: v.optional(care.home),
    death: v.optional(death.home),
    doner: v.optional(doner.home),
    drinks: v.optional(drinks.home),
    driving: v.optional(driving.home),
    family: v.optional(family.home),
    favourite: v.optional(favourite.home),
    fishing: v.optional(fishing.home),
    forum: v.optional(forum.home),
    heidepark: v.optional(heidepark.home),
    museum: v.optional(museum.home),
    insurance: v.optional(insurance.home),
    kitchen: v.optional(kitchen.home),
    milestones: v.optional(milestones.home),
    obsessions: v.optional(obsessions.home),
    benefits: v.optional(benefits.home),
    offices: v.optional(offices.home),
    people: v.optional(people.home),
    police: v.optional(police.home),
    rental: v.optional(rental.home),
    post: v.optional(post.home),
    settle: v.optional(settle.home),
    sleep: v.optional(sleep.home),
    store: v.optional(store.home),
    tax: v.optional(tax.home),
    tiergarten: v.optional(tiergarten.home),
    trash: v.optional(trash.home),
    trouble: v.optional(trouble.home),
    visits: v.optional(visits.home),
    walkies: v.optional(walkies.home),
  })
    .index('by_joinCode', ['joinCode'])
    .index('by_building_and_flat', ['building', 'flat']),

  events: defineTable({
    householdId: v.id('households'),
    text: v.string(),
    // Negative when money left the wallet, positive when it came in.
    money: v.optional(v.number()),
    // What sort of thing happened, and who did it.
    kind: v.optional(v.string()),
    by: v.optional(v.id('users')),
  })
    .index('by_householdId', ['householdId'])
    // For deleting an account, see account.ts.
    .index('by_by', ['by']),

  // The forum: a row is a post, a comment or a vote.
  posts: defineTable(forum.postValidator)
    .index('by_type_and_hidden', ['type', 'hidden'])
    .index('by_type_and_hidden_and_score', ['type', 'hidden', 'score'])
    .index('by_postId', ['postId'])
    .index('by_name', ['name'])
    .index('by_votedOn_and_author', ['votedOn', 'author'])
    .index('by_author', ['author']),

  // Apart from the posts, so that the forum is not read again for each report.
  reports: defineTable({
    postId: v.id('posts'),
    flat: v.id('households'),
    by: v.id('users'),
  })
    .index('by_postId', ['postId'])
    .index('by_by', ['by']),

  // What was scheduled on the deployment the game moves away from. See move.ts.
  waiting: defineTable({ name: v.string(), args: v.any(), at: v.number() }),
})
