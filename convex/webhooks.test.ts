import { createHmac } from "node:crypto"
import type { RequestOptions } from "node:https"

import { afterEach, expect, test, vi } from "vitest"

import { api, internal } from "./_generated/api"
import { acmeProject, only, review, setupBackend, signInAs } from "./test.setup"

const { resolve4, transport } = vi.hoisted(() => ({
  resolve4: vi.fn<(host: string) => Promise<string[]>>(),
  transport: vi.fn<(options: RequestOptions, body: string) => number>(),
}))

vi.mock("node:dns/promises", () => ({
  Resolver: class {
    resolve4 = resolve4
  },
}))
vi.mock("node:https", () => ({
  request: (options: RequestOptions, respond: (response: object) => void) => ({
    on: vi.fn(),
    end: (body: string) =>
      respond({ statusCode: transport(options, body), destroy: vi.fn() }),
  }),
}))

const endpoint = "https://hooks.example.com/events?source=web"
const publicIp = "93.184.216.34"

async function setup() {
  vi.useFakeTimers()
  resolve4.mockResolvedValue([publicIp])
  transport.mockReturnValue(204)
  const backend = setupBackend()
  const { owner, projectId } = await acmeProject(backend)
  const configure = (url: string | null) =>
    owner.as.mutation(api.webhooks.configure, { projectId, url })
  const settings = () => owner.as.query(api.webhooks.settings, { projectId })
  const drain = () =>
    backend.finishAllScheduledFunctions(() => {
      vi.runAllTimers()
    })
  const quote = () =>
    backend.run(async (ctx) => only(await ctx.db.query("testimonials").take(2)))
  return { backend, owner, projectId, configure, settings, drain, quote }
}

afterEach(() => {
  vi.useRealTimers()
  vi.resetAllMocks()
})

test("disabled by default, then signs only identifiers for public submissions", async () => {
  expect.hasAssertions()
  const { backend, projectId, configure, settings, drain } = await setup()
  expect(await settings()).toBeNull()
  await backend.mutation(api.collect.submit, review)
  await configure(endpoint)
  await backend.mutation(api.collect.submit, { ...review, honeypot: "bot" })
  await backend.mutation(api.collect.submit, review)
  expect(transport).not.toHaveBeenCalled()
  await drain()
  const [options, body] = only(transport.mock.calls)
  const hook = await settings()
  expect(hook?.lastAttempt).toMatchObject({
    status: 204,
    attempt: 1,
    retrying: false,
  })
  expect(hook?.secret).toMatch(/^[a-f0-9]{64}$/)
  const signature = createHmac("sha256", hook?.secret ?? "")
    .update(body)
    .digest("hex")
  expect(options).toMatchObject({
    hostname: publicIp,
    servername: "hooks.example.com",
    agent: false,
    method: "POST",
    path: "/events?source=web",
    headers: {
      Host: "hooks.example.com",
      "Testimony-Signature": `v1=${signature}`,
      "Content-Type": "application/json",
    },
  })
  expect(JSON.parse(body)).toStrictEqual({
    version: 1,
    id: expect.any(String),
    timestamp: expect.stringMatching(
      /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/
    ),
    projectId,
    type: "testimonial.submitted",
    testimonial: { id: expect.any(String) },
  })
})

test("only changes in publication emit events and private review fields stay private", async () => {
  expect.hasAssertions()
  const { owner, projectId, configure, drain, quote } = await setup()
  await configure(endpoint)
  await owner.as.mutation(api.testimonials.addManual, {
    projectId,
    customerName: review.customerName,
    text: review.text,
    source: "private source",
    permissionConfirmed: true,
  })
  const { _id: id } = await quote()
  const move = async (status: "approved" | "archived" | "pending") => {
    await owner.as.mutation(api.testimonials.setStatus, { id, status })
    await drain()
  }
  await owner.as.mutation(api.testimonials.setTags, { id, tags: ["private"] })
  await owner.as.mutation(api.testimonials.importCsv, {
    projectId,
    permissionConfirmed: true,
    rows: [{ customerName: review.customerName, text: review.text }],
  })
  await move("archived")
  await move("pending")
  expect(transport).not.toHaveBeenCalled()
  await move("approved")
  await move("approved")
  await move("pending")
  await move("approved")
  await move("archived")
  const events = transport.mock.calls.map(([, body]) => JSON.parse(body))
  expect(events.map((event) => event.type)).toEqual([
    "testimonial.approved",
    "testimonial.unpublished",
    "testimonial.approved",
    "testimonial.unpublished",
  ])
  expect(new Set(events.map((event) => event.id)).size).toBe(4)
  expect(events[0]).toStrictEqual({
    version: 1,
    id: expect.any(String),
    timestamp: expect.any(String),
    type: "testimonial.approved",
    projectId,
    testimonial: { id, name: review.customerName, text: review.text },
  })
  expect(events[1].testimonial).toStrictEqual({ id })
})

test("only the owner can see or change the endpoint, secret and delivery result", async () => {
  expect.hasAssertions()
  const { backend, projectId, configure, settings } = await setup()
  await configure(endpoint)
  const hook = await settings()
  const { as, userId } = await signInAs(backend)
  await expect(as.query(api.webhooks.settings, { projectId })).rejects.toThrow(
    "Project not found"
  )
  await backend.run((ctx) =>
    ctx.db.insert("members", { projectId, userId, role: "member" })
  )
  await expect(as.query(api.webhooks.settings, { projectId })).rejects.toThrow(
    "Only the project owner"
  )
  await expect(
    as.mutation(api.webhooks.configure, { projectId, url: null })
  ).rejects.toThrow("Only the project owner")
  await expect(
    backend.query(api.webhooks.settings, { projectId })
  ).rejects.toThrow("Not signed in")
  const views = JSON.stringify([
    await as.query(api.projects.list, {}),
    await backend.query(api.collect.getForm, { slug: "acme" }),
  ])
  expect(views).not.toContain(endpoint)
  expect(views).not.toContain(hook?.secret)
  expect(await settings()).toEqual(hook)
})

test("queued events cannot follow a replaced or removed endpoint or cross project boundaries", async () => {
  expect.hasAssertions()
  const { backend, owner, configure, settings, drain, quote } = await setup()
  await configure(endpoint)
  const secret = (await settings())?.secret
  await backend.mutation(api.collect.submit, review)
  const { _id: testimonialId } = await quote()
  await configure("https://new.example.com/")
  expect((await settings())?.secret).not.toBe(secret)
  const other = await owner.as.mutation(api.projects.create, {
    name: "Other",
    slug: "other",
  })
  await owner.as.mutation(api.webhooks.configure, {
    projectId: other,
    url: endpoint,
  })
  await backend.mutation(internal.webhooks.enqueue, {
    projectId: other,
    testimonialId,
    type: "testimonial.submitted",
  })
  await drain()
  await owner.as.mutation(api.testimonials.setStatus, {
    id: testimonialId,
    status: "approved",
  })
  await configure(null)
  await drain()
  expect(await settings()).toBeNull()
  expect(transport).not.toHaveBeenCalled()
})

test("no approval content goes out after unpublishing, including on retry", async () => {
  expect.hasAssertions()
  const { backend, owner, configure, drain, quote } = await setup()
  await backend.mutation(api.collect.submit, review)
  const { _id: id } = await quote()
  await configure(endpoint)
  transport.mockReturnValueOnce(503)
  await owner.as.mutation(api.testimonials.setStatus, {
    id,
    status: "approved",
  })
  await vi.advanceTimersByTimeAsync(10)
  await backend.finishInProgressScheduledFunctions()
  expect(transport).toHaveBeenCalledTimes(1)
  await owner.as.mutation(api.testimonials.setStatus, {
    id,
    status: "archived",
  })
  await owner.as.mutation(api.testimonials.remove, { id })
  await drain()
  expect(transport).toHaveBeenCalledTimes(2)
  expect(JSON.parse(transport.mock.calls[1][1])).toMatchObject({
    type: "testimonial.unpublished",
    testimonial: { id },
  })
  expect(transport.mock.calls[1][1]).not.toContain(review.text)
})

test("rejects unsafe URLs without losing the existing configuration", async () => {
  expect.hasAssertions()
  const { configure, settings } = await setup()
  await configure(endpoint)
  const hook = await settings()
  await configure(endpoint)
  for (const url of [
    "http://example.com",
    "https://user:pass@example.com",
    "https://example.com:8443",
    "https://localhost",
    "https://foo.local",
    "https://metadata.google.internal",
    "https://127.1",
    "https://0x7f000001",
    "https://[::1]",
    "https://[::ffff:169.254.169.254]",
    "https://example.com/#fragment",
    "https://example.com/" + "a".repeat(2048),
  ]) {
    await expect(configure(url)).rejects.toThrow("public HTTPS")
  }
  expect(await settings()).toEqual(hook)
})

test("rechecks DNS on retry and rejects mixed answers before opening a socket", async () => {
  expect.hasAssertions()
  const { backend, configure, settings, drain } = await setup()
  await configure(endpoint)
  resolve4
    .mockResolvedValueOnce([publicIp])
    .mockResolvedValue([publicIp, "169.254.169.254"])
  transport.mockReturnValue(429)
  await backend.mutation(api.collect.submit, review)
  await drain()
  expect(resolve4).toHaveBeenCalledTimes(2)
  expect(transport).toHaveBeenCalledTimes(1)
  expect((await settings())?.lastAttempt).toMatchObject({
    status: "blocked",
    attempt: 2,
    retrying: false,
  })
})

test("redirects are terminal and cannot change the collection result", async () => {
  expect.hasAssertions()
  const { backend, configure, settings, drain, quote } = await setup()
  await configure(endpoint)
  transport.mockReturnValue(307)
  await backend.mutation(api.collect.submit, review)
  await drain()
  expect(transport).toHaveBeenCalledTimes(1)
  expect((await settings())?.lastAttempt).toMatchObject({
    status: 307,
    retrying: false,
  })
  expect((await quote()).status).toBe("pending")
})

test("network and server failures stop after three attempts with the same signed event", async () => {
  expect.hasAssertions()
  const { backend, owner, configure, settings, drain, quote } = await setup()
  await backend.mutation(api.collect.submit, review)
  const { _id: id } = await quote()
  await configure(endpoint)
  transport
    .mockImplementationOnce(() => {
      throw new Error("private transport details")
    })
    .mockReturnValue(503)
  const start = Date.now()
  await owner.as.mutation(api.testimonials.setStatus, {
    id,
    status: "approved",
  })
  await drain()
  expect((await quote()).status).toBe("approved")
  expect(transport).toHaveBeenCalledTimes(3)
  expect(Date.now() - start).toBeGreaterThanOrEqual(360000)
  expect(new Set(transport.mock.calls.map(([, body]) => body)).size).toBe(1)
  expect((await settings())?.lastAttempt).toStrictEqual({
    attempt: 3,
    at: expect.any(Number),
    status: 503,
    type: "testimonial.approved",
    retrying: false,
  })
})
