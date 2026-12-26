import aggregate from '@convex-dev/aggregate/convex.config.js'
import authPassword from '@convex-dev/auth/components/password/convex.config.js'
import authUsername from '@convex-dev/auth/components/username/convex.config.js'
import auth from '@convex-dev/auth/convex.config.js'
import migrations from '@convex-dev/migrations/convex.config.js'
import rateLimiter from '@convex-dev/rate-limiter/convex.config.js'
import shardedCounter from '@convex-dev/sharded-counter/convex.config.js'
import { defineApp } from 'convex/server'

const app = defineApp()
app.use(auth)
app.use(authPassword)
app.use(authUsername)
app.use(aggregate, { env: { WORKER_IDLE_COOLDOWN_MS: '1' } })
app.use(shardedCounter)
app.use(rateLimiter)
app.use(migrations)

export default app
