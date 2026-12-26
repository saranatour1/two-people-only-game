import { env } from '../_generated/server'

const LIVE_SITE = 'https://two-people-only.online'
const LOCAL_SITE = 'http://localhost:3000'

const isLocalBackend = env.CONVEX_CLOUD_URL.startsWith('http://127.0.0.1')
const site = new URL(env.SITE_URL ?? (isLocalBackend ? LOCAL_SITE : LIVE_SITE))

export const SITE_NAME = 'Two people, one pet'
export const siteDomain = site.hostname
export const siteOrigins = [
  site.origin,
  ...(site.origin === LIVE_SITE ? ['https://www.two-people-only.online'] : []),
]
