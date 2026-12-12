import { afterEach, expect, test, vi } from "vitest"

import { api } from "./_generated/api"
import { acmeProject, only, review, setupBackend, signInAs } from "./test.setup"

const requests = api.permissionRequests
const quote = {
  customerName: review.customerName,
  customerTitle: "Engineer",
  customerCompany: "Compiler Co",
  rating: review.rating,
  text: review.text,
}
const source = "Private ticket #42"
const paginationOpts = { cursor: null, numItems: 10 }

async function setup() {
  vi.useFakeTimers()
  const backend = setupBackend()
  const { owner, projectId, slug } = await acmeProject(backend)
  const member = await signInAs(backend)
  await backend.run(async (ctx) =>
    ctx.db.insert("members", {
      projectId,
      userId: member.userId,
      role: "member",
    })
  )
  const input = { ...quote, projectId, source }
  const id = await member.as.mutation(requests.create, input)
  const read = async () =>
    only(
      (await owner.as.query(requests.list, { projectId, paginationOpts })).page
    )
  const { token } = await read()
  if (!token) throw new Error("Expected a private link")
  const respond = (decision: "accepted" | "declined") =>
    backend.mutation(requests.respond, { token, decision })
  const csv = async () =>
    (
      await member.as.query(api.testimonials.exportPage, {
        projectId,
        cursor: null,
      })
    ).rows
  return {
    backend,
    projectId,
    slug,
    member,
    owner,
    input,
    id,
    read,
    token,
    respond,
    csv,
  }
}

afterEach(() => {
  vi.useRealTimers()
})

test("only members manage requests and the link reveals just the proposed use", async () => {
  expect.hasAssertions()
  const { backend, input, projectId, id, token, owner, read } = await setup()
  const stranger = await signInAs(backend)
  for (const client of [backend, stranger.as]) {
    await expect(client.mutation(requests.create, input)).rejects.toThrow()
    await expect(
      client.query(requests.list, { projectId, paginationOpts })
    ).rejects.toThrow()
    await expect(client.mutation(requests.cancel, { id })).rejects.toThrow()
  }
  await expect(
    owner.as.mutation(requests.create, { ...input, text: "short" })
  ).rejects.toThrow("Testimonial")
  await expect(
    owner.as.mutation(requests.create, { ...input, source: "x".repeat(501) })
  ).rejects.toThrow("Source")
  await expect(backend.query(requests.get, { token })).resolves.toStrictEqual({
    projectName: "Acme",
    quote,
    terms:
      "I give Acme permission to publish the testimonial and details shown above on its website.",
    expiresAt: (await read()).expiresAt,
  })
  for (const invalid of ["", id, crypto.randomUUID()]) {
    await expect(
      backend.query(requests.get, { token: invalid })
    ).resolves.toBeNull()
    await expect(
      backend.mutation(requests.respond, {
        token: invalid,
        decision: "accepted",
      })
    ).resolves.toBe(false)
  }
  await expect(read()).resolves.toMatchObject({ status: "waiting", token })
})

test("each link keeps its original project and quote when another request is canceled", async () => {
  expect.hasAssertions()
  const { owner, backend, input, projectId, id, token } = await setup()
  const original = await backend.query(requests.get, { token })
  await owner.as.mutation(api.projects.rename, { projectId, name: "New Acme" })
  const text = "We saved a whole day on our next release."
  const secondId = await owner.as.mutation(requests.create, { ...input, text })
  const { page } = await owner.as.query(requests.list, {
    projectId,
    paginationOpts,
  })
  const second = page.find((request) => request._id === secondId)
  if (!second?.token) throw new Error("Expected a second link")
  expect(second.token).not.toBe(token)
  await expect(
    backend.query(requests.get, { token: second.token })
  ).resolves.toMatchObject({
    projectName: "New Acme",
    quote: { ...quote, text },
  })
  await owner.as.mutation(requests.cancel, { id: secondId })
  await expect(
    backend.query(requests.get, { token: second.token })
  ).resolves.toBeNull()
  await expect(backend.query(requests.get, { token })).resolves.toStrictEqual(
    original
  )
  await expect(owner.as.mutation(requests.cancel, { id })).resolves.toBe(true)
})

test("acceptance creates one pending quote with separate consent and requires ordinary approval", async () => {
  expect.hasAssertions()
  const {
    backend,
    projectId,
    slug,
    owner,
    member,
    id,
    token,
    read,
    respond,
    csv,
  } = await setup()
  const widgetId = only(
    await owner.as.query(api.widgets.list, { projectId })
  )._id
  const hidden = async () => {
    await expect(
      backend.query(api.widgets.getPublic, { widgetId })
    ).resolves.toMatchObject({ testimonials: [] })
    await expect(
      backend.query(api.widgets.getWall, { slug })
    ).resolves.toMatchObject({ testimonials: [] })
  }
  await hidden()
  await expect(csv()).resolves.toStrictEqual([])
  await expect(
    owner.as.query(api.testimonials.counts, { projectId })
  ).resolves.toMatchObject({ pending: 0, approved: 0, archived: 0 })
  await owner.as.mutation(api.projects.updateCollection, {
    projectId,
    isCollecting: false,
  })
  const responses = await Promise.all([
    respond("accepted"),
    respond("accepted"),
  ])
  expect(responses.sort()).toStrictEqual([false, true])
  await expect(respond("declined")).resolves.toBe(false)
  await expect(member.as.mutation(requests.cancel, { id })).resolves.toBe(false)
  await expect(backend.query(requests.get, { token })).resolves.toBeNull()
  const request = await read()
  expect(request.status).toBe("accepted")
  expect(request.token).toBeUndefined()
  expect(request.respondedAt).toBeTypeOf("number")
  const row = only(
    (
      await owner.as.query(api.testimonials.list, {
        projectId,
        status: "pending",
        paginationOpts,
      })
    ).page
  )
  expect(row).toMatchObject({
    ...quote,
    customerConsent: { requestId: id, acceptedAt: request.respondedAt, source },
  })
  expect(row.manualEntry).toBeUndefined()
  await expect(csv()).resolves.toStrictEqual([quote])
  await hidden()
  await expect(
    backend.query(api.testimonials.getPublic, { id: row._id })
  ).resolves.toBeNull()
  await member.as.mutation(api.testimonials.setStatus, {
    id: row._id,
    status: "approved",
  })
  const result = await backend.query(api.widgets.getPublic, { widgetId })
  if (result.status !== "ok") throw new Error("Expected a widget")
  expect(only(result.testimonials)).toStrictEqual({
    ...quote,
    _id: row._id,
    _creationTime: row._creationTime,
    avatarUrl: null,
  })
  await owner.as.mutation(api.testimonials.setStatus, {
    id: row._id,
    status: "archived",
  })
  await owner.as.mutation(api.testimonials.remove, { id: row._id })
  await expect(
    owner.as.query(requests.list, { projectId, paginationOpts })
  ).resolves.toMatchObject({ page: [] })
  await expect(respond("accepted")).resolves.toBe(false)
})

test.each(["declined", "canceled", "expired"] as const)(
  "%s requests cannot be used again",
  async (status) => {
    expect.hasAssertions()
    const { backend, member, id, read, token, respond, csv } = await setup()
    if (status === "declined") {
      await expect(respond("declined")).resolves.toBe(true)
    } else if (status === "canceled") {
      await expect(member.as.mutation(requests.cancel, { id })).resolves.toBe(
        true
      )
    } else {
      vi.setSystemTime((await read()).expiresAt)
    }
    await expect(backend.query(requests.get, { token })).resolves.toBeNull()
    await expect(respond("accepted")).resolves.toBe(false)
    await expect(respond("declined")).resolves.toBe(false)
    await expect(member.as.mutation(requests.cancel, { id })).resolves.toBe(
      false
    )
    await backend.finishAllScheduledFunctions(() => {
      vi.runAllTimers()
    })
    const row = await read()
    expect(row.status).toBe(status)
    expect(row.token).toBeUndefined()
    await expect(csv()).resolves.toStrictEqual([])
  }
)
