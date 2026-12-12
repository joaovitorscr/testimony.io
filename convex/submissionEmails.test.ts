import { register as registerResend } from "@convex-dev/resend/test"
import { afterEach, expect, test, vi } from "vitest"

import { api, internal } from "./_generated/api"
import { acmeProject, only, review, setupBackend, signInAs } from "./test.setup"

const email = "owner@example.com"

async function setup() {
  vi.useFakeTimers()
  vi.stubEnv("SITE_URL", "https://app.example.com/,https://preview.example.com")
  vi.stubEnv("RESEND_API_KEY", "fake")
  vi.stubEnv("RESEND_FROM", "notify@example.com")
  const transport = vi.fn(async (_url: string, _request: RequestInit) =>
    Response.json({ data: [{ id: "fake" }] })
  )
  vi.stubGlobal("fetch", transport)
  const backend = setupBackend()
  registerResend(backend)
  const { owner, projectId } = await acmeProject(backend)
  await backend.run(async (ctx) => {
    await ctx.db.patch("users", owner.userId, { email, emailVerified: true })
  })
  const drain = async () =>
    backend.finishAllScheduledFunctions(() => {
      vi.runAllTimers()
    })
  return { backend, owner, projectId, transport, drain }
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

test("a public submission queues one owner email even if the job runs twice", async () => {
  expect.hasAssertions()
  const { backend, owner, projectId, transport, drain } = await setup()
  await expect(
    owner.as.query(api.submissionEmails.settings, { projectId })
  ).resolves.toStrictEqual({ email, enabled: true })
  await backend.mutation(api.collect.submit, review)
  expect(transport).not.toHaveBeenCalled()
  const testimonial = await backend.run(async (ctx) =>
    only(await ctx.db.query("testimonials").take(2))
  )
  await drain()
  expect(transport).toHaveBeenCalledTimes(1)
  const [url, request] = only(transport.mock.calls)
  expect(url).toBe("https://api.resend.com/emails/batch")
  expect(JSON.parse(String(request.body))).toMatchObject([
    {
      from: "notify@example.com",
      to: [email],
      subject: "New testimonial for Acme",
      text: expect.stringContaining(
        "https://app.example.com/projects/acme/testimonials?status=pending"
      ),
    },
  ])
  expect(request.body).toContain(
    "https://app.example.com/projects/acme/settings"
  )
  expect(request.body).not.toContain(review.text)
  await backend.mutation(internal.submissionEmails.notifyOwner, {
    testimonialId: testimonial._id,
  })
  await drain()
  expect(transport).toHaveBeenCalledTimes(1)
  await backend.mutation(api.collect.submit, review)
  await drain()
  expect(transport).toHaveBeenCalledTimes(2)
})

test.each(["manual", "CSV", "permission request"])(
  "%s entries never notify the owner, even if the job is invoked directly",
  async (kind) => {
    expect.hasAssertions()
    const { backend, owner, projectId, transport, drain } = await setup()
    const row = { customerName: review.customerName, text: review.text }
    const args = { projectId, permissionConfirmed: true }
    if (kind === "manual") {
      await owner.as.mutation(api.testimonials.addManual, { ...args, ...row })
    } else if (kind === "permission request") {
      const id = await owner.as.mutation(api.permissionRequests.create, {
        projectId,
        ...row,
      })
      const request = await backend.run(async (ctx) =>
        ctx.db.get("permissionRequests", id)
      )
      if (!request?.token) throw new Error("Expected a permission link")
      await backend.mutation(api.permissionRequests.respond, {
        token: request.token,
        decision: "accepted",
      })
    } else {
      await owner.as.mutation(api.testimonials.importCsv, {
        ...args,
        rows: [row],
      })
    }
    const testimonial = await backend.run(async (ctx) =>
      only(await ctx.db.query("testimonials").take(2))
    )
    await backend.mutation(internal.submissionEmails.notifyOwner, {
      testimonialId: testimonial._id,
    })
    await drain()
    expect(transport).not.toHaveBeenCalled()
  }
)

test("reviewing before delivery and undoing the review do not trigger email", async () => {
  expect.hasAssertions()
  const { backend, owner, transport, drain } = await setup()
  await backend.mutation(api.collect.submit, review)
  const { _id: id } = await backend.run(async (ctx) =>
    only(await ctx.db.query("testimonials").take(2))
  )
  await owner.as.mutation(api.testimonials.setStatus, {
    id,
    status: "approved",
  })
  await drain()
  await owner.as.mutation(api.testimonials.setStatus, { id, status: "pending" })
  await drain()
  expect(transport).not.toHaveBeenCalled()
})

test("only the owner can see or change the preference, including while a job is pending", async () => {
  expect.hasAssertions()
  const { backend, owner, projectId, transport, drain } = await setup()
  const member = await signInAs(backend)
  const args = { projectId, enabled: false }
  await expect(
    member.as.mutation(api.submissionEmails.setEnabled, args)
  ).rejects.toThrow("Project not found")
  await backend.run(async (ctx) =>
    ctx.db.insert("members", {
      projectId,
      userId: member.userId,
      role: "member",
    })
  )
  await expect(
    member.as.query(api.submissionEmails.settings, { projectId })
  ).rejects.toThrow("Only the project owner")
  await expect(
    member.as.mutation(api.submissionEmails.setEnabled, args)
  ).rejects.toThrow("Only the project owner")
  await backend.mutation(api.collect.submit, review)
  await owner.as.mutation(api.submissionEmails.setEnabled, args)
  await expect(
    owner.as.query(api.submissionEmails.settings, { projectId })
  ).resolves.toStrictEqual({ email, enabled: false })
  await drain()
  await backend.mutation(api.collect.submit, review)
  await owner.as.mutation(api.submissionEmails.setEnabled, {
    projectId,
    enabled: true,
  })
  await drain()
  expect(transport).not.toHaveBeenCalled()
  await backend.mutation(api.collect.submit, review)
  await drain()
  expect(transport).toHaveBeenCalledTimes(1)
})

test("honeypots, unverified owners and missing configuration do not send mail", async () => {
  expect.hasAssertions()
  const { backend, owner, transport, drain } = await setup()
  await backend.mutation(api.collect.submit, { ...review, honeypot: "bot" })
  await drain()
  await backend.run(async (ctx) =>
    ctx.db.patch("users", owner.userId, { emailVerified: false })
  )
  await backend.mutation(api.collect.submit, review)
  await drain()
  await backend.run(async (ctx) =>
    ctx.db.patch("users", owner.userId, { emailVerified: true })
  )
  vi.stubEnv("SITE_URL", "broken")
  await backend.mutation(api.collect.submit, review)
  await drain()
  vi.stubEnv("SITE_URL", "https://app.example.com")
  vi.stubEnv("RESEND_API_KEY", undefined)
  await backend.mutation(api.collect.submit, review)
  await drain()
  expect(transport).not.toHaveBeenCalled()
  expect(
    await backend.run(async (ctx) => ctx.db.query("testimonials").take(4))
  ).toHaveLength(3)
})

test("a delivery failure leaves the submission pending", async () => {
  expect.hasAssertions()
  const { backend, transport, drain } = await setup()
  transport.mockResolvedValue(new Response(null, { status: 401 }))
  await backend.mutation(api.collect.submit, review)
  await drain()
  expect(transport).toHaveBeenCalledTimes(1)
  expect(
    await backend.run(async (ctx) => ctx.db.query("testimonials").first())
  ).toMatchObject({ status: "pending", text: review.text })
})
