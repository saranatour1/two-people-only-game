import { env } from '../_generated/server'
import { SITE_NAME, siteOrigins } from './site'

export const sender = () =>
  env.RESEND_API_KEY && env.SENDER_EMAIL
    ? {
        apiKey: env.RESEND_API_KEY,
        from: `${SITE_NAME.replace(',', '')} <${env.SENDER_EMAIL}>`,
      }
    : null

export const linkTo = (page: 'confirm-email' | 'sign-in-with-link') =>
  `${siteOrigins[0]}/${page}`
