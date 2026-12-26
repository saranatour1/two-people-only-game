import { defineSchema, defineTable } from 'convex/server'
import { v } from 'convex/values'
import { backupValidator } from './lib/backups'
import { namesIn } from './lib/parts/tables'
import type { PartName } from './lib/parts/index'
import type { TableName } from './lib/parts/tables'
<<<<<<< HEAD
import { placeValidator } from './lib/spot'
import { lookValidator } from './lib/look'

=======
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
import {
  bellValidator,
  deliveryValidator,
  needsValidator,
  petPlaceValidator,
  reactionValidator,
  tastesValidator,
} from './lib/things'
import * as tiergarten from './lib/tiergarten'
import * as trash from './lib/trash'
import * as trouble from './lib/trouble'
import * as visits from './lib/visits'
import * as walkies from './lib/walkies'

export const shiftValidator = v.object({
  name: v.string(),
  pay: v.number(),
  gross: v.optional(v.number()),
  endsAt: v.number(),
  answered: v.optional(v.number()),
})

>>>>>>> origin/master
const ofResident = {
  householdId: v.id('households'),
  userId: v.id('users'),
}

export const speciesValidator = v.union(
  v.literal('cat'),
  v.literal('dog'),
  v.literal('bird'),
  v.literal('fish'),
)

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

export default defineSchema({
  users: defineTable({
    name: v.optional(v.string()),
    skippedEmail: v.optional(v.boolean()),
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

  coordinates: defineTable({
    ...ofAnybody,
    thing: v.union(v.literal('player'), namesOf('coordinates')),
    place: v.optional(placeValidator),
    x: v.optional(v.number()),
    z: v.optional(v.number()),
    turn: v.optional(v.number()),
  })
    .index('by_userId_and_place', ['userId', 'place'])
    .index('by_householdId_and_thing', ['householdId', 'thing']),

  backups: defineTable({
    userId: v.id('users'),
    ...backupValidator.fields,
  }).index('by_userId', ['userId']),

  rooms: defineTable({
    householdId: v.id('households'),
    building: v.optional(v.number()),
    flat: v.optional(v.number()),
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

  households: defineTable({
    joinCode: v.string(),
    joinCodeExpiresAt: v.optional(v.number()),
    species: speciesValidator,
    petName: v.string(),
    look: v.optional(v.string()),
    wallet: v.number(),
    wasted: v.number(),
<<<<<<< HEAD
    boxes: v.number(),
=======
    needs: v.optional(needsValidator),
    tastes: v.optional(tastesValidator),
    learned: v.optional(v.array(v.string())),
    inventory: v.optional(v.record(v.string(), v.number())),
    boxes: v.number(),
    floorBox: v.optional(boxValidator),
    deliveries: v.optional(v.array(deliveryValidator)),
    lastReaction: v.optional(reactionValidator),
    residents: v.optional(v.array(v.id('users'))),
>>>>>>> origin/master
    lit: v.optional(v.boolean()),
    building: v.optional(v.number()),
    flat: v.optional(v.number()),
    rangAt: v.optional(v.number()),
    nextEventAt: v.optional(v.number()),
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

  posts: defineTable({
    postId: v.optional(v.id('posts')),
    userId: v.optional(v.id('users')),
    townspersonId: v.optional(v.string()),
    name: v.optional(v.string()),
    text: v.string(),
    replyToId: v.optional(v.id('posts')),
    score: v.number(),
    hidden: v.boolean(),
  })
    .index('by_postId_and_hidden', ['postId', 'hidden'])
    .index('by_postId_and_hidden_and_score', ['postId', 'hidden', 'score'])
    .index('by_userId', ['userId'])
    .index('by_name', ['name']),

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

  reports: defineTable({
    postId: v.id('posts'),
    userId: v.id('users'),
    householdId: v.id('households'),
  })
    .index('by_postId', ['postId'])
    .index('by_userId', ['userId']),
})
