import { describe, expect, test } from "vitest"

import { api } from "./_generated/api"
import { THANK_YOU_LIMITS } from "./lib/thankYou"
import { acmeProject, review, setupBackend, signInAs } from "./test.setup"

const draft = {
  heading: "  Thanks for sharing! ",
  message: " We read every story. ",
  label: " Visit Acme ",
  url: " https://example.com/news?from=form#stories ",
}

describe("thank-you page", () => {
  test("only project members can change the confirmation", async () => {
    expect.hasAssertions()
    const backend = setupBackend()
    const { projectId } = await acmeProject(backend)
    const stranger = await signInAs(backend)
    const args = { projectId, ...draft }
    await expect(
      backend.mutation(api.projects.updateThankYou, args)
    ).rejects.toThrow("Not signed in")
    await expect(
      stranger.as.mutation(api.projects.updateThankYou, args)
    ).rejects.toThrow("Project not found")
  })

  test("a member's settings reach successful submissions only and can be reset", async () => {
    expect.hasAssertions()
    const backend = setupBackend()
    const { projectId, slug, owner } = await acmeProject(backend)
    const member = await signInAs(backend)
    await backend.run(async (ctx) =>
      ctx.db.insert("members", {
        projectId,
        userId: member.userId,
        role: "member",
      })
    )
    await expect(
      backend.mutation(api.collect.submit, review)
    ).resolves.toBeNull()
    await member.as.mutation(api.projects.updateThankYou, {
      projectId,
      ...draft,
    })
    const expected = {
      heading: "Thanks for sharing!",
      message: "We read every story.",
      link: {
        label: "Visit Acme",
        url: "https://example.com/news?from=form#stories",
      },
    }
    await expect(
      owner.as.query(api.projects.current, {})
    ).resolves.toMatchObject({ thankYou: expected })
    await expect(
      backend.query(api.collect.getForm, { slug })
    ).resolves.not.toHaveProperty("project.thankYou")
    await expect(
      backend.mutation(api.collect.submit, { ...review, honeypot: "bot" })
    ).resolves.toBeNull()
    await expect(
      backend.mutation(api.collect.submit, { ...review, text: "" })
    ).rejects.toThrow("Testimonial")
    await expect(
      backend.mutation(api.collect.submit, review)
    ).resolves.toStrictEqual(expected)
    const { page } = await owner.as.query(api.testimonials.list, {
      projectId,
      status: "pending",
      paginationOpts: { numItems: 10, cursor: null },
    })
    expect(page).toHaveLength(2)

    const blank = { projectId, heading: "", message: "  ", label: "", url: "" }
    await owner.as.mutation(api.projects.updateThankYou, {
      ...blank,
      message: "Welcome back.",
    })
    await expect(
      backend.mutation(api.collect.submit, review)
    ).resolves.toStrictEqual({ message: "Welcome back." })
    await owner.as.mutation(api.projects.updateThankYou, blank)
    await expect(
      backend.mutation(api.collect.submit, review)
    ).resolves.toBeNull()
  })

  test("rejects incomplete, unsafe and oversized settings without overwriting saved text", async () => {
    expect.hasAssertions()
    const backend = setupBackend()
    const { owner, projectId } = await acmeProject(backend)
    const save = (change: Partial<typeof draft>) =>
      owner.as.mutation(api.projects.updateThankYou, {
        projectId,
        ...draft,
        ...change,
      })
    await save({})
    for (const url of [
      "javascript:alert(1)",
      "data:text/html,test",
      "http://example.com",
      "//example.com",
      "https://",
      "https://user:pass@example.com",
      "https:///example.com",
      "https://example.com\\@evil.test",
      "https://exa\nmple.com",
    ]) {
      await expect(save({ url })).rejects.toThrow("HTTPS")
    }
    await expect(save({ url: " " })).rejects.toThrow("both")
    await expect(save({ label: "" })).rejects.toThrow("both")
    for (const [field, limit] of Object.entries(THANK_YOU_LIMITS)) {
      await expect(save({ [field]: "x".repeat(limit + 1) })).rejects.toThrow(
        "too long"
      )
    }
    await expect(
      backend.mutation(api.collect.submit, review)
    ).resolves.toMatchObject({ heading: "Thanks for sharing!" })
  })
})
