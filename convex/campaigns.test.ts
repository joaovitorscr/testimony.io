import { register as registerResend } from "@convex-dev/resend/test"
import { afterEach, expect, test, vi } from "vitest"

import { api, internal } from "./_generated/api"
import { acmeProject, only, setupBackend, signInAs } from "./test.setup"

const campaigns = api.campaigns
const email = "alex@example.com"

const messages = (request: RequestInit): { to: string[]; text: string }[] =>
  JSON.parse(String(request.body))

async function setup() {
  vi.useFakeTimers()
  vi.stubEnv("SITE_URL", "https://app.example.com,https://preview.example.com")
  vi.stubEnv("RESEND_API_KEY", "fake")
  vi.stubEnv("RESEND_FROM", "notify@example.com")
  vi.stubEnv("EMAIL_CAMPAIGNS", "true")
  const transport = vi.fn(async (_url: string, request: RequestInit) =>
    Response.json({
      data: messages(request).map(() => ({ id: crypto.randomUUID() })),
    })
  )
  vi.stubGlobal("fetch", transport)
  const backend = setupBackend()
  registerResend(backend)
  const { owner, projectId } = await acmeProject(backend)
  const input = { projectId, recipients: email, permissionConfirmed: true }
  const read = async () =>
    (await owner.as.query(campaigns.overview, { projectId })).campaign
  const drain = async () =>
    backend.finishAllScheduledFunctions(() => {
      vi.advanceTimersToNextTimer()
    })
  const sent = () =>
    transport.mock.calls.flatMap(([, request]) => messages(request))
  return {
    backend,
    owner: owner.as,
    projectId,
    transport,
    drain,
    input,
    read,
    sent,
  }
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

test("only the owner can create, inspect or cancel, even for a known campaign id", async () => {
  expect.hasAssertions()
  const { backend, owner, projectId, input, drain, transport } = await setup()
  const member = await signInAs(backend)
  const stranger = await signInAs(backend)
  await backend.run(async (ctx) =>
    ctx.db.insert("members", {
      projectId,
      userId: member.userId,
      role: "member",
    })
  )
  const id = await owner.mutation(campaigns.create, input)
  for (const client of [backend, member.as, stranger.as]) {
    await expect(
      client.query(campaigns.overview, { projectId })
    ).rejects.toThrow()
    await expect(client.mutation(campaigns.create, input)).rejects.toThrow()
    await expect(client.mutation(campaigns.cancel, { id })).rejects.toThrow()
  }
  expect(
    JSON.stringify(await owner.query(campaigns.overview, { projectId }))
  ).not.toContain(email)
  await owner.mutation(campaigns.cancel, { id })
  await drain()
  expect(transport).not.toHaveBeenCalled()
})

test("missing permission, malformed lists, large batches and invalid dates queue nothing", async () => {
  expect.hasAssertions()
  const { owner, input, read } = await setup()
  for (const change of [
    { permissionConfirmed: false },
    { recipients: "" },
    { recipients: email + ", bad" },
    {
      recipients: Array.from(
        { length: 51 },
        (_, i) => `alex${i}@example.com`
      ).join(","),
    },
    { sendAt: Date.now() - 1 },
    { sendAt: NaN },
  ])
    await expect(
      owner.mutation(campaigns.create, { ...input, ...change })
    ).rejects.toThrow()
  expect(await read()).toBeNull()
})

test("ordinary development and notification-only configuration cannot send campaigns", async () => {
  expect.hasAssertions()
  const { owner, projectId, input, transport, drain } = await setup()
  for (const key of [
    "EMAIL_CAMPAIGNS",
    "RESEND_API_KEY",
    "RESEND_FROM",
    "SITE_URL",
  ]) {
    const previous = process.env[key]
    vi.stubEnv(key, undefined)
    await expect(owner.mutation(campaigns.create, input)).rejects.toThrow(
      "disabled"
    )
    expect(
      (await owner.query(campaigns.overview, { projectId })).link
    ).toBeNull()
    vi.stubEnv(key, previous)
  }
  await drain()
  expect(transport).not.toHaveBeenCalled()
})

test("duplicates and replayed jobs send one private plain-text copy per address", async () => {
  expect.hasAssertions()
  const { backend, owner, projectId, input, drain, read, sent } = await setup()
  await owner.mutation(api.submissionEmails.setEnabled, {
    projectId,
    enabled: false,
  })
  const id = await owner.mutation(campaigns.create, {
    ...input,
    recipients: ` ${email}, ALEX@example.com;\nsam@example.com`,
  })
  await expect(owner.mutation(campaigns.create, input)).rejects.toThrow(
    "already queued"
  )
  for (let i = 0; i < 2; i++)
    await backend.mutation(internal.campaigns.processBatch, { id, step: 0 })
  expect(await read()).toMatchObject({ queued: 2, accepted: 0 })
  await drain()
  expect(
    sent()
      .map((m) => m.to)
      .sort()
  ).toEqual([[email], ["sam@example.com"]])
  for (const message of sent()) {
    expect(message.text).toContain("https://app.example.com/c/acme")
    expect(message.text).not.toContain("@")
    expect(message).not.toHaveProperty("cc")
    expect(message).not.toHaveProperty("bcc")
    expect(message).not.toHaveProperty("html")
  }
  expect(await read()).toMatchObject({ queued: 0, accepted: 2, failed: 0 })
})

test("a delayed request honors a later opt-out only in the original project", async () => {
  expect.hasAssertions()
  const { backend, owner, input, drain, read, sent } = await setup()
  await owner.mutation(campaigns.create, input)
  await drain()
  const url = new URL(only(sent()).text.split("\n").at(-1) ?? "")
  expect(url.origin + url.pathname).toBe(
    "https://app.example.com/api/v1/unsubscribe"
  )
  const token = url.hash.slice(1)
  const id = await owner.mutation(campaigns.create, {
    ...input,
    sendAt: Date.now() + 10000,
  })
  await backend.mutation(internal.campaigns.processBatch, { id, step: 0 })
  expect(await read()).toMatchObject({ queued: 1 })
  expect(
    await backend.mutation(campaigns.unsubscribe, {
      token: crypto.randomUUID(),
    })
  ).toBe(false)
  for (let i = 0; i < 2; i++)
    expect(await backend.mutation(campaigns.unsubscribe, { token })).toBe(true)
  await drain()
  expect(await read()).toMatchObject({ skipped: 1, queued: 0, accepted: 0 })
  const other = await owner.mutation(api.projects.create, {
    name: "Other",
    slug: "other",
  })
  await owner.mutation(campaigns.create, { ...input, projectId: other })
  await drain()
  expect(sent()).toHaveLength(2)
  expect(sent()[1]?.text).toContain("/c/other")
})

test.each(["cancel", "pause", "disable"])(
  "%s before a scheduled send stops the queue",
  async (action) => {
    expect.hasAssertions()
    const { owner, input, projectId, drain, read, transport } = await setup()
    const id = await owner.mutation(campaigns.create, {
      ...input,
      sendAt: Date.now() + 10000,
    })
    if (action === "cancel") await owner.mutation(campaigns.cancel, { id })
    if (action === "pause") {
      await owner.mutation(api.projects.updateCollection, {
        projectId,
        isCollecting: false,
      })
      await expect(owner.mutation(campaigns.create, input)).rejects.toThrow(
        "paused"
      )
    }
    if (action === "disable") vi.stubEnv("EMAIL_CAMPAIGNS", undefined)
    await drain()
    expect(transport).not.toHaveBeenCalled()
    expect(await read()).toMatchObject({ queued: 0, canceled: 1 })
  }
)

test.each(["cancel", "pause"])(
  "%s stops both the component queue and the remaining batch",
  async (action) => {
    expect.hasAssertions()
    const { backend, owner, input, drain, read, transport } = await setup()
    const id = await owner.mutation(campaigns.create, {
      ...input,
      recipients: Array.from(
        { length: 8 },
        (_, i) => `alex${i}@example.com`
      ).join(","),
    })
    await backend.mutation(internal.campaigns.processBatch, { id, step: 0 })
    const campaign = await backend.run(async (ctx) =>
      ctx.db.get("campaigns", id)
    )
    expect(campaign?.pending).toHaveLength(5)
    expect(campaign?.remaining).toHaveLength(3)
    if (action === "cancel") await owner.mutation(campaigns.cancel, { id })
    else
      await owner.mutation(api.projects.updateCollection, {
        projectId: input.projectId,
        isCollecting: false,
      })
    await drain()
    expect(transport).not.toHaveBeenCalled()
    expect(await read()).toMatchObject({ queued: 0, canceled: 8 })
  }
)

test("a transient failure retries with the same provider key and counts one acceptance", async () => {
  expect.hasAssertions()
  const { owner, input, drain, read, transport } = await setup()
  transport.mockResolvedValueOnce(new Response(null, { status: 503 }))
  await owner.mutation(campaigns.create, input)
  await drain()
  const keys = transport.mock.calls.map(([, request]) =>
    new Headers(request.headers).get("Idempotency-Key")
  )
  expect(keys).toEqual([expect.any(String), keys[0]])
  expect(await read()).toMatchObject({ accepted: 1, failed: 0, queued: 0 })
})

test("permanent failures are counted separately from provider acceptance", async () => {
  expect.hasAssertions()
  const { owner, input, drain, read, transport } = await setup()
  transport.mockResolvedValue(new Response(null, { status: 401 }))
  await owner.mutation(campaigns.create, input)
  await drain()
  expect(transport).toHaveBeenCalledTimes(1)
  expect(await read()).toMatchObject({ accepted: 0, failed: 1, queued: 0 })
})

test("unsubscribing during backoff stops a retry after a transient failure", async () => {
  expect.hasAssertions()
  const { backend, owner, input, drain, transport, sent, read } = await setup()
  transport.mockResolvedValueOnce(new Response(null, { status: 503 }))
  await owner.mutation(campaigns.create, input)
  for (let i = 0; i < 20 && !transport.mock.calls.length; i++) {
    vi.advanceTimersToNextTimer()
    await backend.finishInProgressScheduledFunctions()
  }
  const token = new URL(only(sent()).text.split("\n").at(-1) ?? "").hash.slice(
    1
  )
  await backend.mutation(campaigns.unsubscribe, { token })
  await drain()
  expect(transport).toHaveBeenCalledTimes(1)
  expect(await read()).toMatchObject({ skipped: 1, queued: 0, accepted: 0 })
})

test("later batches continue after a failure and release all queued addresses", async () => {
  expect.hasAssertions()
  const { backend, owner, input, drain, transport, read, sent } = await setup()
  transport.mockResolvedValueOnce(new Response(null, { status: 401 }))
  const recipients = Array.from({ length: 7 }, (_, i) => `alex${i}@example.com`)
  const id = await owner.mutation(campaigns.create, {
    ...input,
    recipients: recipients.join(","),
  })
  await drain()
  expect(
    sent()
      .flatMap((message) => message.to)
      .sort()
  ).toEqual(recipients)
  expect(await read()).toMatchObject({ accepted: 2, failed: 5, queued: 0 })
  const campaign = await backend.run((ctx) => ctx.db.get("campaigns", id))
  expect(campaign?.remaining).toEqual([])
  expect(campaign?.pending).toEqual([])
})
