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

  test.each([
    "grid",
    "list",
    "carousel",
    "single",
    "masonry",
    "badge",
  ] as const)(
    "saves %s on the existing widget without narrowing its public data",
    async (layout) => {
      expect.hasAssertions()
      const backend = setupBackend()
      const { owner, projectId, widgetId } = await projectWithWidget(backend)
      await backend.run(async (ctx) => {
        for (const customerName of ["Ada", "Lin"]) {
          await ctx.db.insert("testimonials", {
            projectId,
            customerName,
            text: review.text,
            status: "approved",
          })
        }
      })
      const settings = {
        ...DEFAULT_WIDGET_SETTINGS,
        layout,
        theme: "auto",
      } as const
      await owner.as.mutation(api.widgets.updateSettings, {
        widgetId,
        settings,
      })
      const widget = await backend.query(api.widgets.getPublic, { widgetId })
      expect(widget).toMatchObject({
        settings,
        testimonials: [{ customerName: "Lin" }, { customerName: "Ada" }],
      })
      await expect(
        backend.query(api.widgets.getWall, { slug: "acme" })
      ).resolves.toStrictEqual({ projectName: "Acme", ...widget })
    }
  )

  test("rejects unknown layouts", async () => {
    expect.hasAssertions()
    const backend = setupBackend()
    const { owner, widgetId } = await projectWithWidget(backend)
    await expect(
      owner.as.mutation(api.widgets.updateSettings, {
        widgetId,
        settings: { ...DEFAULT_WIDGET_SETTINGS, layout: "unknown" as never },
      })
    ).rejects.toThrow("unknown")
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

describe("widget tag filter", () => {
  test("filters out unrelated pins and promotes matching pins before the cap", async () => {
    expect.hasAssertions()
    const backend = setupBackend()
    const { owner, projectId, widgetId } = await projectWithWidget(backend)
    const tagFilter = "homepage"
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
    await owner.as.mutation(api.testimonials.setFeatured, {
      id: ids[101],
      featured: true,
    })
    for (const id of ids) {
      await owner.as.mutation(api.testimonials.setTags, {
        id,
        tags: [id === ids[101] ? "other" : tagFilter],
      })
    }
    await owner.as.mutation(api.testimonials.setFeatured, {
      id: ids[0],
      featured: true,
    })
    await owner.as.mutation(api.widgets.setTagFilter, { widgetId, tagFilter })

    const widget = await backend.query(api.widgets.getPublic, { widgetId })
    assert(widget.status === "ok")
    expect(widget.testimonials.map((quote) => quote._id)).toStrictEqual([
      ids[0],
      ...ids.slice(2, 101).reverse(),
    ])
    await expect(
      backend.query(api.widgets.getWall, { slug: "acme" })
    ).resolves.toStrictEqual({ projectName: "Acme", ...widget })
    const args = { projectId, tagFilter, order: "newest" } as const
    await expect(
      owner.as.query(api.testimonials.listApproved, args)
    ).resolves.toStrictEqual(widget.testimonials)
    await expect(
      owner.as.query(api.testimonials.listApproved, { ...args, snapshot: true })
    ).resolves.toStrictEqual(widget.testimonials.slice(0, 2))

    await owner.as.mutation(api.testimonials.setFeatured, {
      id: ids[0],
      featured: false,
    })
    const unpinned = await owner.as.query(api.testimonials.listApproved, args)
    expect(unpinned.map((quote) => quote._id)).toStrictEqual(
      ids.slice(1, 101).reverse()
    )
  })

  test("selects matching approvals before the cap and keeps tags private", async () => {
    expect.hasAssertions()
    const backend = setupBackend()
    const { owner, projectId, widgetId } = await projectWithWidget(backend)
    const ids = await backend.run(async (ctx) => {
      const rows = []
      for (let i = 0; i < 103; i++) {
        rows.push(
          await ctx.db.insert("testimonials", {
            projectId,
            status: "approved",
            customerName: String(i),
            text: review.text,
          })
        )
      }
      return rows
    })
    for (const id of [ids[102], ids[0]]) {
      await owner.as.mutation(api.testimonials.setTags, {
        id,
        tags: [" Home   Page ", "home page", "private"],
      })
    }
    await expect(
      owner.as.query(api.testimonials.listTags, { projectId })
    ).resolves.toStrictEqual({
      tags: ["home page", "private"],
      hasMore: false,
    })
    for (const order of ["newest", "oldest"] as const) {
      const settings = { ...DEFAULT_WIDGET_SETTINGS, order }
      const tagFilter = "Home Page"
      const preview = await owner.as.query(api.testimonials.listApproved, {
        projectId,
        order,
        tagFilter,
      })
      expect(preview.map(({ customerName }) => customerName)).toStrictEqual(
        order === "newest" ? ["102", "0"] : ["0", "102"]
      )
      await owner.as.mutation(api.widgets.setTagFilter, {
        widgetId,
        tagFilter: "Home Page",
      })
      await owner.as.mutation(api.widgets.updateSettings, {
        widgetId,
        settings,
      })
      const result = await backend.query(api.widgets.getPublic, { widgetId })
      expect(result).toStrictEqual({
        status: "ok",
        settings,
        testimonials: preview,
      })
      await expect(
        backend.query(api.widgets.getWall, { slug: "acme" })
      ).resolves.toStrictEqual({ projectName: "Acme", ...result })
      expect(JSON.stringify(result)).not.toMatch(/home page|private/iu)
      expect(preview[0]).not.toHaveProperty("tags")
    }
    await owner.as.mutation(api.widgets.setTagFilter, {
      widgetId,
      tagFilter: null,
    })
    const unfiltered = await backend.query(api.widgets.getPublic, { widgetId })
    expect(unfiltered).toHaveProperty("testimonials.length", 100)
  })

  test("pages through distinct tags independently of the review queue", async () => {
    expect.hasAssertions()
    const backend = setupBackend()
    const { owner, projectId } = await projectWithWidget(backend)
    const names = Array.from({ length: 51 }, (_, index) => `tag-${100 + index}`)
    for (let start = 0; start < names.length; start += 10) {
      const id = await backend.run(async (ctx) =>
        ctx.db.insert("testimonials", {
          projectId,
          status: "pending",
          customerName: "Ada",
          text: review.text,
        })
      )
      await owner.as.mutation(api.testimonials.setTags, {
        id,
        tags: names.slice(start, start + 10),
      })
    }
    const page = await owner.as.query(api.testimonials.listTags, { projectId })
    expect(page).toStrictEqual({ tags: names.slice(0, 50), hasMore: true })
    await expect(
      owner.as.query(api.testimonials.listTags, {
        projectId,
        after: page.tags.at(-1),
      })
    ).resolves.toStrictEqual({ tags: names.slice(50), hasMore: false })
  })

  test("tracks approval, retagging and deletion without falling back to all quotes", async () => {
    expect.hasAssertions()
    const backend = setupBackend()
    const { owner, projectId, widgetId } = await projectWithWidget(backend)
    const member = await signInAs(backend)
    await backend.run(async (ctx) => {
      await ctx.db.insert("members", {
        projectId,
        userId: member.userId,
        role: "member",
      })
      await ctx.db.insert("testimonials", {
        projectId,
        status: "approved",
        customerName: "Other",
        text: review.text,
      })
    })
    await backend.mutation(api.collect.submit, review)
    const list = async () =>
      member.as.query(api.testimonials.list, {
        projectId,
        status: "pending",
        paginationOpts: { numItems: 10, cursor: null },
      })
    const id = only((await list()).page)._id
    const setTags = async (tags: string[]) =>
      member.as.mutation(api.testimonials.setTags, { id, tags })
    const publicQuotes = async () => {
      const result = await backend.query(api.widgets.getPublic, { widgetId })
      if (result.status !== "ok") {
        throw new Error("Expected the project widget")
      }
      return result.testimonials
    }
    await setTags(["Example"])
    expect(only((await list()).page).tags).toStrictEqual(["example"])
    await member.as.mutation(api.widgets.setTagFilter, {
      widgetId,
      tagFilter: "example",
    })
    await expect(publicQuotes()).resolves.toStrictEqual([])
    await member.as.mutation(api.testimonials.setStatus, {
      id,
      status: "approved",
    })
    await expect(publicQuotes()).resolves.toMatchObject([{ _id: id }])
    await setTags([])
    await expect(publicQuotes()).resolves.toStrictEqual([])
    await setTags(["example"])
    await expect(publicQuotes()).resolves.toMatchObject([{ _id: id }])
    await member.as.mutation(api.testimonials.setStatus, {
      id,
      status: "archived",
    })
    await expect(publicQuotes()).resolves.toStrictEqual([])
    await member.as.mutation(api.testimonials.remove, { id })
    await expect(
      owner.as.query(api.testimonials.listTags, { projectId })
    ).resolves.toStrictEqual({ tags: [], hasMore: false })
  })

  test("scopes tag names and changes to members of the owning project", async () => {
    expect.hasAssertions()
    const backend = setupBackend()
    const { owner, projectId, widgetId } = await projectWithWidget(backend)
    const stranger = await signInAs(backend)
    const other = await stranger.as.mutation(api.projects.create, {
      name: "Other",
      slug: "other",
    })
    const id = await backend.run(async (ctx) =>
      ctx.db.insert("testimonials", {
        projectId: other,
        status: "approved",
        customerName: "Other",
        text: review.text,
      })
    )
    await expect(
      owner.as.mutation(api.testimonials.setTags, { id, tags: ["private"] })
    ).rejects.toThrow("Project not found")
    await expect(
      owner.as.query(api.testimonials.listTags, { projectId: other })
    ).rejects.toThrow("Project not found")
    for (const tags of [
      [" "],
      ["one,two"],
      ["a".repeat(33)],
      Array.from({ length: 11 }, (_, i) => String(i)),
    ]) {
      await expect(
        stranger.as.mutation(api.testimonials.setTags, { id, tags })
      ).rejects.toThrow("Use")
    }
    await expect(
      stranger.as.mutation(api.widgets.setTagFilter, {
        widgetId,
        tagFilter: "private",
      })
    ).rejects.toThrow("Project not found")
    await stranger.as.mutation(api.testimonials.setTags, {
      id,
      tags: ["private"],
    })
    await expect(
      owner.as.query(api.testimonials.listTags, { projectId })
    ).resolves.toMatchObject({ tags: [] })
    await owner.as.mutation(api.widgets.setTagFilter, {
      widgetId,
      tagFilter: "private",
    })
    await expect(
      backend.query(api.widgets.getPublic, { widgetId })
    ).resolves.toMatchObject({ testimonials: [] })
  })
})

describe("project widgets", () => {
  test("members can manage a second widget without changing existing links or the wall", async () => {
    const backend = setupBackend()
    const { owner, projectId, widgetId } = await projectWithWidget(backend)
    const member = await signInAs(backend)
    const quote = await backend.run(async (ctx) => {
      await ctx.db.insert("members", {
        projectId,
        userId: member.userId,
        role: "member",
      })
      return ctx.db.insert("testimonials", {
        projectId,
        status: "approved",
        customerName: review.customerName,
        text: review.text,
      })
    })
    await owner.as.mutation(api.testimonials.setTags, {
      id: quote,
      tags: ["home"],
    })
    await owner.as.mutation(api.widgets.setTagFilter, {
      widgetId,
      tagFilter: "home",
    })
    const original = await backend.query(api.widgets.getPublic, { widgetId })
    expect(original).toMatchObject({ testimonials: [{ _id: quote }] })
    const list = () => owner.as.query(api.widgets.list, { projectId })
    expect(only(await list())).toMatchObject({
      _id: widgetId,
      name: "Main widget",
    })

    const second = await member.as.mutation(api.widgets.create, {
      projectId,
      name: "  Pricing   page ",
    })
    expect(await list()).toMatchObject([
      { _id: widgetId, tagFilter: "home" },
      { _id: second, name: "Pricing page", ...DEFAULT_WIDGET_SETTINGS },
    ])
    await expect(
      backend.query(api.widgets.getPublic, { widgetId: second })
    ).resolves.toStrictEqual(original)
    const settings = {
      ...DEFAULT_WIDGET_SETTINGS,
      theme: "dark",
      layout: "list",
    } as const
    await member.as.mutation(api.widgets.setTagFilter, {
      widgetId: second,
      tagFilter: "pricing",
    })
    await member.as.mutation(api.widgets.rename, {
      widgetId: second,
      name: "Plans",
    })
    await member.as.mutation(api.widgets.updateSettings, {
      widgetId: second,
      settings,
    })
    await member.as.mutation(api.widgets.rename, { widgetId, name: "Website" })
    await expect(
      backend.query(api.widgets.getPublic, { widgetId: second })
    ).resolves.toStrictEqual({
      status: "ok",
      settings,
      testimonials: [],
    })
    expect(await list()).toMatchObject([
      { _id: widgetId, name: "Website", tagFilter: "home" },
      { _id: second, name: "Plans", tagFilter: "pricing" },
    ])
    await expect(
      owner.as.query(api.widgets.get, { projectId })
    ).resolves.toMatchObject({
      _id: widgetId,
      tagFilter: "home",
      ...DEFAULT_WIDGET_SETTINGS,
    })
    await expect(
      backend.query(api.widgets.getWall, { slug: "acme" })
    ).resolves.toStrictEqual({
      projectName: "Acme",
      ...original,
    })
    await expect(
      member.as.mutation(api.widgets.remove, { widgetId })
    ).rejects.toThrow("can't be deleted")
    await member.as.mutation(api.widgets.remove, { widgetId: second })
    await expect(
      backend.query(api.widgets.getPublic, { widgetId: second })
    ).resolves.toStrictEqual({ status: "not-found" })
    await expect(
      member.as.mutation(api.widgets.updateSettings, {
        widgetId: second,
        settings,
      })
    ).rejects.toThrow("Widget not found")
    expect(only(await list())._id).toBe(widgetId)
    await expect(
      backend.query(api.widgets.getPublic, { widgetId })
    ).resolves.toStrictEqual(original)
  })

  test("blocks access from other projects even with a public widget ID", async () => {
    const backend = setupBackend()
    const { owner, projectId } = await acmeProject(backend)
    const other = await signInAs(backend)
    const otherId = await other.as.mutation(api.projects.create, {
      name: "Other",
      slug: "other",
    })
    const widgetId = await owner.as.mutation(api.widgets.create, {
      projectId,
      name: "Pricing",
    })
    await expect(
      backend.query(api.widgets.list, { projectId })
    ).rejects.toThrow("Not signed in")
    await expect(
      other.as.query(api.widgets.list, { projectId })
    ).rejects.toThrow("Project not found")
    await expect(
      other.as.mutation(api.widgets.create, { projectId, name: "Pricing" })
    ).rejects.toThrow("Project not found")
    await expect(
      other.as.mutation(api.widgets.rename, { widgetId, name: "Homepage" })
    ).rejects.toThrow("Project not found")
    await expect(
      other.as.mutation(api.widgets.remove, { widgetId })
    ).rejects.toThrow("Project not found")
    await other.as.mutation(api.widgets.create, {
      projectId: otherId,
      name: "Pricing",
    })
    const widgets = await other.as.query(api.widgets.list, {
      projectId: otherId,
    })
    expect(widgets.map((widget) => widget.projectId)).toStrictEqual([
      otherId,
      otherId,
    ])
  })

  test("rejects blank, oversized and ambiguous names including the unnamed default", async () => {
    const backend = setupBackend()
    const { owner, projectId, widgetId } = await projectWithWidget(backend)
    const create = (name: string) =>
      owner.as.mutation(api.widgets.create, { projectId, name })
    await expect(create(" ")).rejects.toThrow("between 1 and 50")
    await expect(create("x".repeat(51))).rejects.toThrow("between 1 and 50")
    await expect(create("MAIN widget")).rejects.toThrow("already in use")
    await create("Pricing page")
    await expect(
      owner.as.mutation(api.widgets.rename, {
        widgetId,
        name: " pricing  PAGE ",
      })
    ).rejects.toThrow("already in use")
  })
})
