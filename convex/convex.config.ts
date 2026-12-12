import authGithub from "@convex-dev/auth/components/github/convex.config.js"
import authGoogle from "@convex-dev/auth/components/google/convex.config.js"
import authPassword from "@convex-dev/auth/components/password/convex.config.js"
import authUsername from "@convex-dev/auth/components/username/convex.config.js"
import auth from "@convex-dev/auth/convex.config.js"
import rateLimiter from "@convex-dev/rate-limiter/convex.config.js"
import resend from "@convex-dev/resend/convex.config.js"
import { defineApp } from "convex/server"
import { v } from "convex/values"

const app = defineApp({
  env: {
    AUTH_GOOGLE_CLIENT_ID: v.string(),
    AUTH_GOOGLE_CLIENT_SECRET: v.string(),
    AUTH_GITHUB_CLIENT_ID: v.string(),
    AUTH_GITHUB_CLIENT_SECRET: v.string(),
    /** Comma-separated frontend origins allowed as OAuth redirect targets. */
    SITE_URL: v.optional(v.string()),
    DOMAIN_VERCEL_TOKEN: v.optional(v.string()),
    DOMAIN_VERCEL_PROJECT_ID: v.optional(v.string()),
    DOMAIN_VERCEL_TEAM_ID: v.optional(v.string()),
    RESEND_API_KEY: v.optional(v.string()),
    RESEND_FROM: v.optional(v.string()),
    EMAIL_CAMPAIGNS: v.optional(v.literal("true")),
    /** Turns on email + password accounts on development deployments. */
    AUTH_DEV_PASSWORD: v.optional(v.literal("true")),
  },
})

app.use(auth)

app.use(authGoogle, {
  httpPrefix: "/oauth/google",
  env: {
    CLIENT_ID: app.env.AUTH_GOOGLE_CLIENT_ID,
    CLIENT_SECRET: app.env.AUTH_GOOGLE_CLIENT_SECRET,
  },
})

app.use(authGithub, {
  httpPrefix: "/oauth/github",
  env: {
    CLIENT_ID: app.env.AUTH_GITHUB_CLIENT_ID,
    CLIENT_SECRET: app.env.AUTH_GITHUB_CLIENT_SECRET,
  },
})

app.use(authPassword)
app.use(authUsername)
app.use(rateLimiter)
app.use(resend)

export default app
