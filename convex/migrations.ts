import { Migrations } from '@convex-dev/migrations'
import { components } from './_generated/api'
import type { DataModel } from './_generated/dataModel'
import * as oldPlayers from './lib/oldPlayers'

const migrations = new Migrations<DataModel>(components.migrations)

export const fillOldFields = migrations.define({
  table: 'users',
  batchSize: 20,
  migrateOne: oldPlayers.fillOldFields,
})

export const run = migrations.runner()
