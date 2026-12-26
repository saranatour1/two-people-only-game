import { defineSchema, defineTable } from 'convex/server'
import { v } from 'convex/values'
import * as air from './lib/air'
import * as anger from './lib/anger'
import { backupValidator } from './lib/backups'
import { boxValidator } from './lib/box'
import * as bath from './lib/bath'
import { ROWS } from './lib/rows/index'
import { rowsOf } from './lib/rows/rowsOf'
import { namesIn } from './lib/parts/tables'
import type { PartName } from './lib/parts/index'
import type { TableName } from './lib/parts/tables'
import { goingValidator, placeValidator, spotValidator } from './lib/spot'
import * as care from './lib/care'
import { clockValidator } from './lib/clock'
import * as condition from './lib/condition'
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
import { lookValidator, storedLookValidator } from './lib/look'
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

export const needValidator = v.object({ level: v.number(), at: v.number() })

export const speciesValidator = v.union(
  v.literal('cat'),
  v.literal('dog'),
  v.literal('bird'),
  v.literal('fish'),
)

export const reactionValidator = v.object({
  kind: v.union(
    v.literal('loved'),
    v.literal('ate'),
    v.literal('refused'),
    v.literal('played'),
    v.literal('box'),
  ),
  itemId: v.string(),
  atToys: v.optional(v.boolean()),
  at: v.number(),
})

export const deliveryValidator = v.object({
  id: v.string(),
  itemId: v.string(),
  arrivesAt: v.number(),
})

export const shiftValidator = v.object({
  name: v.string(),
  pay: v.number(),
  gross: v.optional(v.number()),
  endsAt: v.number(),
  answered: v.optional(v.number()),
})

export const bellValidator = v.object({ fromFlat: v.number(), at: v.number() })

export const petPlaceValidator = v.union(
  v.object({ at: v.literal('flat') }),
  v.object({ at: v.literal('lap'), userId: v.id('users') }),
  v.object({ at: v.literal('out'), userId: v.id('users') }),
  v.object({ at: v.literal('lost') }),
  v.object({ at: v.literal('grandma') }),
)

const ofResident = {
  householdId: v.id('households'),
  userId: v.id('users'),
}

const ofHome = {
  householdId: v.id('households'),
  userId: v.optional(v.id('users')),
}

const ofAnybody = {
  householdId: v.optional(v.id('households')),
  userId: v.optional(v.id('users')),
}

const namesOf = (table: TableName) =>
  v.union(
    ...namesIn(table).map((name) => v.literal(name as `${PartName}.${string}`)),
  )

export const activityValidator = v.union(
  v.object({
    ...ofResident,
    kind: v.literal('online'),
    endsAt: v.number(),
  }),
  v.object({
    ...ofResident,
    kind: v.literal('bedtime'),
    endsAt: v.number(),
  }),
  v.object({
    ...ofResident,
    kind: v.literal('onlineCheck'),
    endsAt: v.number(),
  }),
  v.object({
    ...ofHome,
    kind: namesOf('activities'),
    name: v.optional(v.string()),
    status: v.optional(v.string()),
    startedAt: v.optional(v.number()),
    endsAt: v.optional(v.number()),
    position: v.optional(v.number()),
  }),
  v.object({
    userId: v.id('users'),
    kind: v.literal('gesture'),
    name: v.string(),
    startedAt: v.number(),
  }),
)

export const coordinatesValidator = v.object({
  ...ofAnybody,
  thing: v.union(v.literal('player'), namesOf('coordinates')),
  place: v.optional(placeValidator),
  x: v.optional(v.number()),
  z: v.optional(v.number()),
  turn: v.optional(v.number()),
})

export default defineSchema({
  users: defineTable({
    name: v.optional(v.string()),
    skippedEmail: v.optional(v.boolean()),
    householdId: v.optional(v.id('households')),
    shift: v.optional(shiftValidator),
    spot: v.optional(spotValidator),
    seenUntil: v.optional(v.number()),
    look: v.optional(storedLookValidator),
    online: v.optional(v.boolean()),
    movedInAt: v.optional(v.number()),
    keeps: v.optional(
      v.object({
        deadUntil: v.optional(v.number()),
        jailUntil: v.optional(v.number()),
        offences: v.optional(v.array(condition.offenceValidator)),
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
  }),

  residents: defineTable({
    userId: v.id('users'),
    householdId: v.id('households'),
    messagesVisibleFrom: v.optional(v.number()),
  })
    .index('by_userId', ['userId'])
    .index('by_householdId', ['householdId']),

  looks: defineTable({ userId: v.id('users'), ...lookValidator.fields }).index(
    'by_userId',
    ['userId'],
  ),

  shifts: defineTable({
    userId: v.id('users'),
    jobName: v.string(),
    pay: v.number(),
    payBeforeTax: v.optional(v.number()),
    endsAt: v.number(),
    answeredNumber: v.optional(v.number()),
  }).index('by_userId', ['userId']),

  activities: defineTable(
    v.union(
      ...activityValidator.members,
      v.object({
        ...ofResident,
        kind: v.literal('online'),
        endsAt: v.number(),
        nextCheckAt: v.optional(v.number()),
      }),
      ...rowsOf(ROWS),
    ),
  )
    .index('by_householdId_and_kind_and_userId', [
      'householdId',
      'kind',
      'userId',
    ])
    .index('by_userId_and_kind', ['userId', 'kind']),

  levels: defineTable({
    ...ofAnybody,
    name: v.union(
      v.literal('speed'),
      v.literal('speed.sideways'),
      v.literal('speed.turning'),
      namesOf('levels'),
    ),
    amount: v.optional(v.number()),
    measuredAt: v.optional(v.number()),
    position: v.optional(v.number()),
  })
    .index('by_householdId_and_name_and_userId', [
      'householdId',
      'name',
      'userId',
    ])
    .index('by_userId_and_name', ['userId', 'name']),

  items: defineTable({
    ...ofAnybody,
    place: v.union(v.literal('hands'), namesOf('items')),
    itemId: v.optional(v.string()),
    count: v.optional(v.number()),
    position: v.optional(v.number()),
  })
    .index('by_householdId_and_place_and_userId', [
      'householdId',
      'place',
      'userId',
    ])
    .index('by_userId_and_place', ['userId', 'place']),

  notes: defineTable({
    ...ofHome,
    topic: namesOf('notes'),
    text: v.string(),
    writtenAt: v.optional(v.number()),
    position: v.optional(v.number()),
  }).index('by_householdId_and_topic_and_userId', [
    'householdId',
    'topic',
    'userId',
  ]),

  coordinates: defineTable(
    v.union(
      v.object({
        userId: v.id('users'),
        place: placeValidator,
        x: v.number(),
        z: v.number(),
        turn: v.number(),
        carrying: v.nullable(v.string()),
        gesture: v.optional(v.string()),
        gestureCount: v.optional(v.number()),
        measuredAt: v.optional(v.number()),
        speedX: v.optional(v.number()),
        speedZ: v.optional(v.number()),
        turnSpeed: v.optional(v.number()),
      }),
      coordinatesValidator,
    ),
  )
    .index('by_userId_and_place', ['userId', 'place'])
    .index('by_householdId_and_thing', ['householdId', 'thing']),

  backups: defineTable({
    userId: v.id('users'),
    ...backupValidator.fields,
  }).index('by_userId', ['userId']),

  whereabouts: defineTable({
    userId: v.id('users'),
    spot: v.optional(spotValidator),
    going: v.optional(goingValidator),
    seenUntil: v.optional(v.number()),
    looksAt: v.optional(v.number()),
    home: v.optional(v.object({ building: v.number(), flat: v.number() })),
  })
    .index('by_userId_and_place', ['userId', 'spot.place'])
    .index('by_building_and_place', [
      'home.building',
      'spot.place',
      'home.flat',
    ]),

  rooms: defineTable({
    householdId: v.id('households'),
    building: v.optional(v.number()),
    flat: v.optional(v.number()),
    players: v.array(v.id('users')),
    lit: v.boolean(),
    boxOnMat: v.boolean(),
  })
    .index('by_householdId', ['householdId'])
    .index('by_building_and_flat', ['building', 'flat']),

  messages: defineTable({
    roomId: v.union(v.id('rooms'), v.null()),
    userId: v.id('users'),
    name: v.optional(v.string()),
    message: v.string(),
  })
    .index('by_roomId', ['roomId'])
    .index('by_userId_and_roomId', ['userId', 'roomId']),

  sessions: defineTable({
    userId: v.id('users'),
    spot: v.optional(spotValidator),
    going: v.optional(goingValidator),
    seenUntil: v.optional(v.number()),
    looksAt: v.optional(v.number()),
    online: v.optional(v.boolean()),
  }).index('by_userId_and_place', ['userId', 'spot.place']),

  households: defineTable({
    joinCode: v.string(),
    movedParts: v.optional(v.array(v.string())),
    joinCodeExpiresAt: v.optional(v.number()),
    species: speciesValidator,
    petName: v.string(),
    look: v.optional(v.string()),
    wallet: v.number(),
    wasted: v.number(),
    needs: v.object({ food: needValidator, fun: needValidator }),
    tastes: v.object({
      lovedFood: v.string(),
      okayFoods: v.array(v.string()),
      lovedToy: v.string(),
    }),
    learned: v.array(v.string()),
    inventory: v.record(v.string(), v.number()),
    boxes: v.number(),
    floorBox: v.optional(boxValidator),
    deliveries: v.array(deliveryValidator),
    lastReaction: v.optional(reactionValidator),
    residents: v.optional(v.array(v.id('users'))),
    lit: v.optional(v.boolean()),
    building: v.optional(v.number()),
    flat: v.optional(v.number()),
    bell: v.optional(bellValidator),
    rangAt: v.optional(v.number()),
    mat: v.optional(v.object({ fromFlat: v.number() })),
    players: v.optional(condition.home),
    petAt: v.optional(petPlaceValidator),
    clock: v.optional(clockValidator),
    nextEventAt: v.optional(v.number()),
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
    money: v.optional(v.number()),
    kind: v.optional(v.string()),
    by: v.optional(v.id('users')),
  })
    .index('by_householdId', ['householdId'])
    .index('by_by', ['by']),

  posts: defineTable(forum.postValidator)
    .index('by_postId_and_hidden', ['postId', 'hidden'])
    .index('by_postId_and_hidden_and_score', ['postId', 'hidden', 'score'])
    .index('by_userId', ['userId'])
    .index('by_name', ['name'])
    .index('by_votedOn_and_author', ['votedOn', 'author'])
    .index('by_author', ['author']),

  votes: defineTable({
    postId: v.id('posts'),
    userId: v.optional(v.id('users')),
    townspersonId: v.optional(v.string()),
    isUp: v.boolean(),
  })
    .index('by_postId_and_userId_and_townspersonId', [
      'postId',
      'userId',
      'townspersonId',
    ])
    .index('by_userId', ['userId']),

  reports: defineTable(
    v.union(
      v.object({
        postId: v.id('posts'),
        userId: v.id('users'),
        householdId: v.id('households'),
      }),
      v.object({
        postId: v.id('posts'),
        flat: v.id('households'),
        by: v.id('users'),
      }),
    ),
  )
    .index('by_postId', ['postId'])
    .index('by_userId', ['userId'])
    .index('by_by', ['by']),

  waiting: defineTable({ name: v.string(), args: v.any(), at: v.number() }),
})
