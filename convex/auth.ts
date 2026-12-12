import { setupGithub } from "@convex-dev/auth/methods/github/server"
import { setupGoogle } from "@convex-dev/auth/methods/google/server"
import { setupUsernamePassword } from "@convex-dev/auth/methods/username-password/server"
import { setupConvexAuth } from "@convex-dev/auth/server"
import { ConvexError, v } from "convex/values"

import { components, internal } from "./_generated/api"
import { env, mutation } from "./_generated/server"

export const experimental_reuseContext = true

const allowedRedirectOrigins = (env.SITE_URL ?? "http://localhost:3000")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean)

const auth = setupConvexAuth({ component: components.auth })

export const { signOut, refreshSession, isAuthenticated } = auth

const userCallbacks = {
  createUser: internal.users.createUser,
  onSignIn: internal.users.onSignIn,
}

export const { startSignInWithGoogle, completeSignInWithGoogle } = setupGoogle(
  auth,
  {
    component: components.authGoogle,
    allowedRedirectOrigins,
  }
).attachUserCallbacks(userCallbacks)

export const { startSignInWithGithub, completeSignInWithGithub } = setupGithub(
  auth,
  {
    component: components.authGithub,
    allowedRedirectOrigins,
  }
).attachUserCallbacks(userCallbacks)

const password = setupUsernamePassword(auth, {
  component: components.authPassword,
  usernameComponent: components.authUsername,
}).attachUserCallbacks({ createUser: internal.users.createUser })

/** Reject disabled password requests before doing any account or hashing work. */
const passwordDisabled = mutation({
  args: { username: v.string(), password: v.string() },
  returns: v.null(),
  handler: (): never => {
    throw new ConvexError(
      "Email and password sign-in is turned off on this deployment."
    )
  },
})

const passwordEnabled = env.AUTH_DEV_PASSWORD === "true"
export const signUpWithUsernamePassword = passwordEnabled
  ? password.signUpWithUsernamePassword
  : passwordDisabled
export const signInWithUsernamePassword = passwordEnabled
  ? password.signInWithUsernamePassword
  : passwordDisabled
