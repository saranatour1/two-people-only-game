import aggregate from '@convex-dev/aggregate/convex.config.js'
import authEmail from '@convex-dev/auth/components/email/convex.config.js'
import authPassword from '@convex-dev/auth/components/password/convex.config.js'
import authUsername from '@convex-dev/auth/components/username/convex.config.js'
import auth from '@convex-dev/auth/convex.config.js'
import rateLimiter from '@convex-dev/rate-limiter/convex.config.js'
import resend from '@convex-dev/resend/convex.config.js'
import shardedCounter from '@convex-dev/sharded-counter/convex.config.js'
import { defineApp } from 'convex/server'
import { v } from 'convex/values'

const app = defineApp({
  env: {
    RESEND_API_KEY: v.optional(v.string()),
    SENDER_EMAIL: v.optional(v.string()),
    SITE_URL: v.optional(v.string()),
  },
})
app.use(auth)
app.use(authPassword)
app.use(authUsername)
app.use(authEmail)
app.use(resend)
app.use(aggregate)
app.use(shardedCounter)
app.use(rateLimiter)

export default app
