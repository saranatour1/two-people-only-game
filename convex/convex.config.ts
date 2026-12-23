import aggregate from '@convex-dev/aggregate/convex.config.js'
import authPassword from '@convex-dev/auth/components/password/convex.config.js'
import authUsername from '@convex-dev/auth/components/username/convex.config.js'
import auth from '@convex-dev/auth/convex.config.js'
import batchedReplay from '@convex-dev/batched-replay/convex.config.js'
import rateLimiter from '@convex-dev/rate-limiter/convex.config.js'
import shardedCounter from '@convex-dev/sharded-counter/convex.config.js'
import staticHosting from '@convex-dev/static-hosting/convex.config'
import { defineApp } from 'convex/server'

// The game's page is served from the root of the convex.site address.
const app = defineApp({ httpPrefix: '/api' })
app.use(auth)
app.use(authPassword)
app.use(authUsername)
app.use(aggregate)
app.use(shardedCounter)
app.use(batchedReplay)
app.use(rateLimiter)
app.use(staticHosting, { httpPrefix: '/' })

export default app
