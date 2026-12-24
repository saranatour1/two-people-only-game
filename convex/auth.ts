import { setupUsernamePassword } from '@convex-dev/auth/methods/username-password/server'
import { setupConvexAuth } from '@convex-dev/auth/server'
import { components, internal } from './_generated/api'

const auth = setupConvexAuth({
  component: components.auth,
  // Every browser asks for a new token this often. Signing out does not wait for
  // it: who somebody is comes from their session, which is gone at once.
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
