import { setupUsernamePasskey } from '@convex-dev/auth/methods/username-passkey/server'
import { setupUsernamePassword } from '@convex-dev/auth/methods/username-password/server'
import { setupConvexAuth } from '@convex-dev/auth/server'
import { components, internal } from './_generated/api'
import { SITE_NAME, siteDomain, siteOrigins } from './lib/site'

const auth = setupConvexAuth({
  component: components.auth,
  accessTokenTtlSeconds: 60 * 60,
})
export const { signOut, refreshSession, isAuthenticated } = auth

export const {
  signUpWithUsernamePassword,
  signInWithUsernamePassword,
  changePassword,
} = setupUsernamePassword(auth, {
  component: components.authPassword,
  usernameComponent: components.authUsername,
}).attachUserCallbacks({ createUser: internal.users.createUser })

export const {
  startAutofillSignInWithUsernamePasskey: startPasskeySignIn,
  finishSignInWithUsernamePasskey: finishPasskeySignIn,
  finishAddPasskey,
} = setupUsernamePasskey(auth, {
  component: components.authPasskey,
  usernameComponent: components.authUsername,
  rpId: siteDomain,
  rpName: SITE_NAME,
  origin: siteOrigins,
}).attachUserCallbacks({ createUser: internal.users.createUser })
