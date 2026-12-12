import { assert, describe, expect, test } from "vitest"

import { api } from "./_generated/api"
import {
  acmeProject,
  type Backend,
  only,
  review,
  setupBackend,
  signInAs,
} from "./test.setup"
import { DEFAULT_WIDGET_SETTINGS } from "./widgets"

async function projectWithWidget(backend: Backend) {
  const { owner, projectId } = await acmeProject(backend)
  const widget = await owner.as.query(api.widgets.get, { projectId })
  if (widget === null) {
    throw new Error("A project always has a widget")
  }
  return { owner, projectId, widgetId: widget._id }
}

describe("public widget", () => {
  test("reports unknown widgets", async () => {
    expect.hasAssertions()
    const backend = setupBackend()

    await expect(
      backend.query(api.widgets.getPublic, { widgetId: "nope" })
    ).resolves.toStrictEqual({ status: "not-found" })
  })

  test("works on any site, with no setup", async () => {
    expect.hasAssertions()
    const backend = setupBackend()
    const { widgetId } = await projectWithWidget(backend)

    await expect(
      backend.query(api.widgets.getPublic, { widgetId })
    ).resolves.toStrictEqual({
      status: "ok",
      settings: DEFAULT_WIDGET_SETTINGS,
      testimonials: [],
    })
  })

  test("shows approved testimonials only, in the chosen order", async () => {
    expect.hasAssertions()
    const backend = setupBackend()
    const { owner, projectId, widgetId } = await projectWithWidget(backend)
    await backend.mutation(api.collect.submit, {
      ...review,
      customerName: "First",
    })
    await backend.mutation(api.collect.submit, {
      ...review,
      customerName: "Second",
    })
    await backend.mutation(api.collect.submit, {
      ...review,
      customerName: "Pending",
    })
    await backend.mutation(api.collect.submit, {
      ...review,
      customerName: "Archived",
    })
    const { page } = await owner.as.query(api.testimonials.list, {
      projectId,
      status: "pending",
      paginationOpts: { numItems: 10, cursor: null },
    })
    const idOf = (name: string) =>
      only(page.filter((testimonial) => testimonial.customerName === name))._id
    await Promise.all([
      owner.as.mutation(api.testimonials.setStatus, {
        id: idOf("First"),
        status: "approved",
      }),
      owner.as.mutation(api.testimonials.setStatus, {
        id: idOf("Second"),
        status: "approved",
      }),
      owner.as.mutation(api.testimonials.setStatus, {
        id: idOf("Archived"),
        status: "archived",
      }),
    ])

    await expect(
      backend.query(api.widgets.getPublic, { widgetId })
    ).resolves.toMatchObject({
      testimonials: [{ customerName: "Second" }, { customerName: "First" }],
    })

    await owner.as.mutation(api.widgets.updateSettings, {
      widgetId,
      settings: { ...DEFAULT_WIDGET_SETTINGS, order: "oldest" },
    })
    const widget = await backend.query(api.widgets.getPublic, { widgetId })
    expect(widget).toMatchObject({
      testimonials: [{ customerName: "First" }, { customerName: "Second" }],
    })
    await expect(
      backend.query(api.widgets.getWall, { slug: "acme" })
    ).resolves.toStrictEqual({ projectName: "Acme", ...widget })
  })

  test.each(["newest", "oldest"] as const)(
    "features before the cap and keeps %s first in both groups",
    async (order) => {
      expect.hasAssertions()
      const backend = setupBackend()
      const { owner, projectId, widgetId } = await projectWithWidget(backend)
      const ids = await backend.run(async (ctx) => {
        const rows = []
        for (let i = 0; i < 102; i++) {
          rows.push(
            await ctx.db.insert("testimonials", {
              projectId,
              customerName: String(i),
              text: review.text,
              status: "approved",
            })
          )
        }
        return rows
      })
      await owner.as.mutation(api.widgets.updateSettings, {
        widgetId,
        settings: { ...DEFAULT_WIDGET_SETTINGS, order },
      })
      for (const id of [ids[0], ids[101]]) {
        await owner.as.mutation(api.testimonials.setFeatured, {
          id,
          featured: true,
        })
      }

      const chronological = order === "oldest" ? ids : ids.toReversed()
      const expected = [
        chronological[0],
        chronological[101],
        ...chronological.slice(1, 99),
      ]
      const result = await backend.query(api.widgets.getPublic, { widgetId })
      assert(result.status === "ok")
      expect(result.testimonials.map((item) => item._id)).toStrictEqual(
        expected
      )
      await expect(
        owner.as.query(api.testimonials.listApproved, { projectId, order })
      ).resolves.toStrictEqual(result.testimonials)
      await expect(
        owner.as.query(api.testimonials.listApproved, {
          projectId,
          order,
          snapshot: true,
        })
      ).resolves.toStrictEqual(result.testimonials.slice(0, 2))

      await owner.as.mutation(api.testimonials.setFeatured, {
        id: chronological[101],
        featured: false,
      })
      const unfeatured = await owner.as.query(api.testimonials.listApproved, {
        projectId,
        order,
      })
      expect(unfeatured.map((item) => item._id)).toStrictEqual(
        chronological.slice(0, 100)
      )
    }
  )

  test("rejects invalid colors and strangers", async () => {
    expect.hasAssertions()
    const backend = setupBackend()
    const { owner, widgetId } = await projectWithWidget(backend)
    const stranger = await signInAs(backend)

    await expect(
      owner.as.mutation(api.widgets.updateSettings, {
        widgetId,
        settings: { ...DEFAULT_WIDGET_SETTINGS, accentColor: "red" },
      })
    ).rejects.toThrow("Invalid color")
    await expect(
      stranger.as.mutation(api.widgets.updateSettings, {
        widgetId,
        settings: DEFAULT_WIDGET_SETTINGS,
      })
    ).rejects.toThrow("Project not found")
  })
})

describe("public wall", () => {
  test("distinguishes an unknown slug from an empty project", async () => {
    expect.hasAssertions()
    const backend = setupBackend()
    const { slug } = await acmeProject(backend)

    await expect(
      backend.query(api.widgets.getWall, { slug: "unknown" })
    ).resolves.toStrictEqual({ status: "not-found" })
    await expect(
      backend.query(api.widgets.getWall, { slug })
    ).resolves.toStrictEqual({
      status: "ok",
      projectName: "Acme",
      settings: DEFAULT_WIDGET_SETTINGS,
      testimonials: [],
    })
  })

  test("keeps the public link after a rename or pause and excludes private fields", async () => {
    expect.hasAssertions()
    const backend = setupBackend()
    const { owner, projectId, slug } = await acmeProject(backend)
    await backend.mutation(api.collect.submit, review)
    const { page } = await owner.as.query(api.testimonials.list, {
      projectId,
      status: "pending",
      paginationOpts: { numItems: 1, cursor: null },
    })
    const { _id, _creationTime } = only(page)
    await owner.as.mutation(api.testimonials.setStatus, {
      id: _id,
      status: "approved",
    })
    await owner.as.mutation(api.projects.rename, {
      projectId,
      name: "Acme Labs",
    })
    await owner.as.mutation(api.projects.updateCollection, {
      projectId,
      isCollecting: false,
      prompt: "Tell us about your experience",
    })

    await expect(
      backend.query(api.widgets.getWall, { slug })
    ).resolves.toStrictEqual({
      status: "ok",
      projectName: "Acme Labs",
      settings: DEFAULT_WIDGET_SETTINGS,
      testimonials: [
        {
          _id,
          _creationTime,
          customerName: review.customerName,
          text: review.text,
          rating: review.rating,
          avatarUrl: null,
        },
      ],
    })
  })
})
