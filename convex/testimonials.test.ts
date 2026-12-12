import { describe, expect, test } from "vitest"

import { api } from "./_generated/api"
import { acmeProject, only, review, setupBackend, signInAs } from "./test.setup"

describe("reviewing testimonials", () => {
  test("a submission moves from pending to approved to archived", async () => {
    expect.hasAssertions()
    const backend = setupBackend()
    const { owner, projectId } = await acmeProject(backend)
    await backend.mutation(api.collect.submit, review)
    const list = async (status: "pending" | "approved" | "archived") => {
      const { page } = await owner.as.query(api.testimonials.list, {
        projectId,
        status,
        paginationOpts: { numItems: 10, cursor: null },
      })
      return page
    }
    const { _id: id } = only(await list("pending"))

    await owner.as.mutation(api.testimonials.setStatus, {
      id,
      status: "approved",
    })
    await expect(list("pending")).resolves.toStrictEqual([])
    await expect(
      owner.as.query(api.testimonials.counts, { projectId })
    ).resolves.toStrictEqual({
      pending: 0,
      approved: 1,
      archived: 0,
      cap: 100,
    })

    await expect(
      owner.as.mutation(api.testimonials.remove, { id })
    ).rejects.toThrow("Archive the testimonial")
    await owner.as.mutation(api.testimonials.setStatus, {
      id,
      status: "archived",
    })
    expect(only(await list("archived"))._id).toBe(id)
    await owner.as.mutation(api.testimonials.remove, { id })
    await expect(list("archived")).resolves.toStrictEqual([])
  })

  test("only members can feature approved quotes and leaving approval clears the pin", async () => {
    expect.hasAssertions()
    const backend = setupBackend()
    const { owner, projectId } = await acmeProject(backend)
    const member = await signInAs(backend)
    await backend.mutation(api.collect.submit, review)
    const { page } = await owner.as.query(api.testimonials.list, {
      projectId,
      status: "pending",
      paginationOpts: { numItems: 1, cursor: null },
    })
    const { _id: id } = only(page)
    const feature = () =>
      member.as.mutation(api.testimonials.setFeatured, { id, featured: true })
    const read = () =>
      backend.run(async (ctx) => ctx.db.get("testimonials", id))
    const approve = () =>
      owner.as.mutation(api.testimonials.setStatus, { id, status: "approved" })
    await approve()
    await expect(feature()).rejects.toThrow("Project not found")
    await expect(
      backend.mutation(api.testimonials.setFeatured, { id, featured: true })
    ).rejects.toThrow("Not signed in")
    await backend.run(async (ctx) =>
      ctx.db.insert("members", {
        projectId,
        userId: member.userId,
        role: "member",
      })
    )

    for (const status of ["archived", "pending"] as const) {
      await feature()
      await approve()
      expect((await read())?.featured).toBe(true)
      await owner.as.mutation(api.testimonials.setStatus, { id, status })
      await expect(feature()).rejects.toThrow("Only approved")
      await expect(
        owner.as.query(api.testimonials.listApproved, {
          projectId,
          order: "newest",
        })
      ).resolves.toStrictEqual([])
      await approve()
      expect((await read())?.featured).toBeUndefined()
    }
  })

  test("strangers can neither read nor change a project's testimonials", async () => {
    expect.hasAssertions()
    const backend = setupBackend()
    const { owner, projectId } = await acmeProject(backend)
    await backend.mutation(api.collect.submit, review)
    const { page } = await owner.as.query(api.testimonials.list, {
      projectId,
      status: "pending",
      paginationOpts: { numItems: 10, cursor: null },
    })
    const stranger = await signInAs(backend)

    await expect(
      stranger.as.query(api.testimonials.counts, { projectId })
    ).rejects.toThrow("Project not found")
    await expect(
      stranger.as.mutation(api.testimonials.setStatus, {
        id: only(page)._id,
        status: "approved",
      })
    ).rejects.toThrow("Project not found")
    await expect(
      stranger.as.mutation(api.testimonials.remove, { id: only(page)._id })
    ).rejects.toThrow("Project not found")
  })
})

describe("public testimonial links", () => {
  test("only the approved quote and project name are public", async () => {
    expect.hasAssertions()
    const backend = setupBackend()
    const { owner, projectId } = await acmeProject(backend)
    const fields = {
      customerName: review.customerName,
      customerTitle: "Engineer",
      customerCompany: "Compiler Co",
      rating: review.rating,
      text: review.text,
    }
    await owner.as.mutation(api.testimonials.addManual, {
      ...fields,
      projectId,
      permissionConfirmed: true,
      source: "Private support thread",
    })
    const { page } = await owner.as.query(api.testimonials.list, {
      projectId,
      status: "pending",
      paginationOpts: { numItems: 1, cursor: null },
    })
    const { _id: id, _creationTime } = only(page)
    const read = () => backend.query(api.testimonials.getPublic, { id })
    await expect(read()).resolves.toBeNull()

    await owner.as.mutation(api.testimonials.setStatus, {
      id,
      status: "approved",
    })
    await owner.as.mutation(api.testimonials.setTags, { id, tags: ["vip"] })
    await owner.as.mutation(api.testimonials.setFeatured, {
      id,
      featured: true,
    })
    await backend.run(async (ctx) =>
      ctx.db.insert("testimonials", {
        projectId,
        customerName: "Another customer",
        text: "Another approval",
        status: "approved",
      })
    )
    const testimonial = { _id: id, _creationTime, ...fields, avatarUrl: null }
    await expect(read()).resolves.toStrictEqual({
      projectName: "Acme",
      testimonial,
    })
    await owner.as.mutation(api.projects.rename, {
      projectId,
      name: "Acme Labs",
    })
    await owner.as.mutation(api.projects.updateCollection, {
      projectId,
      isCollecting: false,
      prompt: "Private prompt",
    })
    await expect(read()).resolves.toStrictEqual({
      projectName: "Acme Labs",
      testimonial,
    })

    await owner.as.mutation(api.testimonials.setStatus, {
      id,
      status: "archived",
    })
    await expect(read()).resolves.toBeNull()
    await owner.as.mutation(api.testimonials.remove, { id })
    await expect(read()).resolves.toBeNull()
  })

  test("malformed and wrong-table IDs give the same unavailable result", async () => {
    expect.hasAssertions()
    const backend = setupBackend()
    const { projectId } = await acmeProject(backend)
    for (const id of ["", "not-an-id", "one/two", projectId]) {
      await expect(
        backend.query(api.testimonials.getPublic, { id })
      ).resolves.toBeNull()
    }
  })
})

describe("manual testimonials", () => {
  const entry = {
    customerName: review.customerName,
    text: review.text,
    permissionConfirmed: true,
  }

  test("members can queue feedback while collection is paused, keeping its source private after approval", async () => {
    expect.hasAssertions()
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
    await owner.as.mutation(api.projects.updateCollection, {
      projectId,
      isCollecting: false,
    })
    const widget = await owner.as.query(api.widgets.get, { projectId })
    if (!widget) throw new Error("Missing widget")
    const getPublic = () =>
      backend.query(api.widgets.getPublic, { widgetId: widget._id })

    await member.as.mutation(api.testimonials.addManual, {
      ...entry,
      projectId,
      customerName: " Grace Hopper ",
      customerTitle: " Rear Admiral ",
      customerCompany: "  ",
      text: ` ${entry.text} `,
      rating: 5,
      source: " Support ticket #42 ",
    })
    const { page } = await owner.as.query(api.testimonials.list, {
      projectId,
      status: "pending",
      paginationOpts: { numItems: 10, cursor: null },
    })
    const pending = only(page)
    expect(pending.manualEntry).toStrictEqual({
      source: "Support ticket #42",
      permissionConfirmedBy: member.userId,
    })
    await expect(getPublic()).resolves.toMatchObject({ testimonials: [] })
    await expect(
      backend.query(api.widgets.getWall, { slug })
    ).resolves.toMatchObject({
      testimonials: [],
    })

    await owner.as.mutation(api.testimonials.setStatus, {
      id: pending._id,
      status: "approved",
    })
    const result = await getPublic()
    if (result.status !== "ok") throw new Error("Missing widget")
    await expect(
      backend.query(api.widgets.getWall, { slug })
    ).resolves.toStrictEqual({
      projectName: "Acme",
      ...result,
    })
    expect(only(result.testimonials)).toStrictEqual({
      _id: pending._id,
      _creationTime: pending._creationTime,
      customerName: entry.customerName,
      customerTitle: "Rear Admiral",
      text: entry.text,
      rating: 5,
      avatarUrl: null,
    })
  })

  test("only project members can add feedback", async () => {
    expect.hasAssertions()
    const backend = setupBackend()
    const { projectId } = await acmeProject(backend)
    const stranger = await signInAs(backend)
    const args = { ...entry, projectId }
    await expect(
      backend.mutation(api.testimonials.addManual, args)
    ).rejects.toThrow("Not signed in")
    await expect(
      stranger.as.mutation(api.testimonials.addManual, args)
    ).rejects.toThrow("Project not found")
  })

  test("permission and valid feedback are required, a source and rating are optional", async () => {
    expect.hasAssertions()
    const backend = setupBackend()
    const { owner, projectId } = await acmeProject(backend)
    const args = { ...entry, projectId }
    const add = api.testimonials.addManual
    await expect(
      owner.as.mutation(add, { ...args, permissionConfirmed: false })
    ).rejects.toThrow("permission")
    await expect(
      owner.as.mutation(add, { ...args, customerName: " " })
    ).rejects.toThrow("name")
    await expect(
      owner.as.mutation(add, { ...args, text: "  short   " })
    ).rejects.toThrow("between 10 and 5000")
    await expect(
      owner.as.mutation(add, { ...args, rating: 4.5 })
    ).rejects.toThrow("Rating")
    await expect(
      owner.as.mutation(add, { ...args, source: "a".repeat(501) })
    ).rejects.toThrow("Source")
    await owner.as.mutation(add, args)
    const { page } = await owner.as.query(api.testimonials.list, {
      projectId,
      status: "pending",
      paginationOpts: { numItems: 10, cursor: null },
    })
    expect(only(page).manualEntry).toStrictEqual({
      permissionConfirmedBy: owner.userId,
    })
  })
})
