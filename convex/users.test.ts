import { describe, expect, test, vi } from "vitest"

import { api } from "./_generated/api"
import { setupBackend } from "./test.setup"

const credentials = {
  username: "ada@example.com",
  password: "correct horse battery",
}

describe("development email + password", () => {
  test("is refused unless the deployment opts in", async () => {
    expect.hasAssertions()
    const backend = setupBackend()

    await expect(
      backend.mutation(api.auth.signUpWithUsernamePassword, credentials)
    ).rejects.toThrow("turned off")
    const users = await backend.run(async (ctx) =>
      ctx.db.query("users").collect()
    )
    expect(users).toHaveLength(0)
  })

  test("can sign in before the development profile finishes and still respects the opt-in", async () => {
    expect.hasAssertions()
    vi.stubEnv("AUTH_DEV_PASSWORD", "true")
    vi.resetModules()
    vi.useFakeTimers()
    const backend = setupBackend()

    await expect(
      backend.mutation(api.auth.signUpWithUsernamePassword, credentials)
    ).resolves.toMatchObject({ status: "complete" })
    await expect(
      backend.mutation(api.auth.signInWithUsernamePassword, credentials)
    ).resolves.toMatchObject({ status: "complete" })
    await backend.finishAllScheduledFunctions(() => {
      vi.runAllTimers()
    })
    vi.useRealTimers()

    const [user] = await backend.run(async (ctx) =>
      ctx.db.query("users").collect()
    )
    expect(user).toMatchObject({
      email: "ada@example.com",
      name: "ada",
      emailVerified: false,
    })

    await expect(
      backend.mutation(api.auth.signInWithUsernamePassword, credentials)
    ).resolves.toMatchObject({ status: "complete" })
    await expect(
      backend.mutation(api.auth.signInWithUsernamePassword, {
        ...credentials,
        password: "incorrect horse battery",
      })
    ).resolves.toMatchObject({
      status: "error",
      userError: { error: "INVALID_CREDENTIALS" },
    })
    vi.stubEnv("AUTH_DEV_PASSWORD", undefined)
    vi.resetModules()
    await expect(
      backend.mutation(api.auth.signInWithUsernamePassword, credentials)
    ).rejects.toThrow("turned off")
  })
})
