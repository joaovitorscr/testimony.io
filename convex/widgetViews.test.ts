import { afterEach, expect, test, vi } from "vitest"

import { api } from "./_generated/api"
import { DAY, viewReport } from "./lib/analytics"
import { acmeProject, only, setupBackend, signInAs } from "./test.setup"

async function setupViews() {
  const backend = setupBackend()
  const { owner, projectId } = await acmeProject(backend)
  const widget = only(await owner.as.query(api.widgets.list, { projectId }))
  return { backend, owner: owner.as, projectId, widgetId: widget._id }
}

afterEach(() => vi.useRealTimers())

test("views belong to one widget and only its project can read them", async () => {
  const { backend, owner, projectId, widgetId } = await setupViews()
  const other = await signInAs(backend)
  await other.as.mutation(api.projects.create, { name: "Other", slug: "other" })
  const second = await owner.mutation(api.widgets.create, {
    projectId,
    name: "Pricing",
  })

  await backend.query(api.widgets.getPublic, { widgetId })
  await backend.query(api.widgets.getWall, { slug: "acme" })
  await expect(
    owner.query(api.widgets.getViews, { widgetId })
  ).resolves.toEqual({ total: 0, days: [] })
  await backend.mutation(api.widgets.recordView, { widgetId })
  await expect(
    owner.query(api.widgets.getViews, { widgetId })
  ).resolves.toMatchObject({ total: 1 })
  await expect(
    owner.query(api.widgets.getViews, { widgetId: second })
  ).resolves.toMatchObject({ total: 0 })
  await expect(
    other.as.query(api.widgets.getViews, { widgetId })
  ).rejects.toThrow("Project not found")
  await expect(
    backend.query(api.widgets.getViews, { widgetId })
  ).rejects.toThrow("Not signed in")
  const result = await backend.query(api.widgets.getPublic, { widgetId })
  expect(Object.keys(result).sort()).toEqual([
    "settings",
    "status",
    "testimonials",
  ])
})

test("malformed, wrong-table and retired IDs leave no counters", async () => {
  const { backend, owner, projectId } = await setupViews()
  const widgetId = await owner.mutation(api.widgets.create, {
    projectId,
    name: "Pricing",
  })
  await backend.mutation(api.widgets.recordView, { widgetId })
  await owner.mutation(api.widgets.remove, { widgetId })
  for (const id of ["", "bad", projectId, widgetId]) {
    await backend.mutation(api.widgets.recordView, { widgetId: id })
  }
  expect(
    await backend.run((ctx) => ctx.db.query("widgetViews").first())
  ).toBeNull()
  await expect(
    owner.query(api.widgets.getViews, { widgetId })
  ).resolves.toBeNull()
})

test("UTC midnight rolls the week forward, preserving the total across gaps", async () => {
  vi.useFakeTimers()
  const midnight = Date.UTC(2027, 0, 1)
  vi.setSystemTime(midnight - 1000)
  const { backend, owner, widgetId } = await setupViews()
  const view = () => backend.mutation(api.widgets.recordView, { widgetId })
  const read = () => owner.query(api.widgets.getViews, { widgetId })
  await view()
  vi.setSystemTime(midnight)
  await view()
  await view()
  const views = await read()
  expect(views?.days.slice(-2)).toEqual([
    { day: midnight - DAY, count: 1 },
    { day: midnight, count: 2 },
  ])
  const later = midnight + 6 * DAY
  expect(
    viewReport(later, 7, views?.days ?? []).days.map(({ count }) => count)
  ).toEqual([2, 0, 0, 0, 0, 0, 0])
  vi.setSystemTime(later)
  await view()
  const latest = await read()
  expect(latest?.total).toBe(4)
  expect(
    viewReport(later, 7, latest?.days ?? []).days.map(({ count }) => count)
  ).toEqual([2, 0, 0, 0, 0, 0, 1])
})

test("limits writes per widget and resumes in the next minute", async () => {
  vi.useFakeTimers()
  const now = Date.UTC(2027, 0, 1)
  vi.setSystemTime(now)
  const { backend, owner, widgetId } = await setupViews()
  await backend.run((ctx) =>
    ctx.db.insert("widgetViews", {
      widgetId,
      minute: now / 60_000,
      minuteCount: 299,
      total: 299,
      days: [{ day: now, count: 299 }],
    })
  )
  const view = () => backend.mutation(api.widgets.recordView, { widgetId })
  await view()
  await view()
  await expect(
    owner.query(api.widgets.getViews, { widgetId })
  ).resolves.toMatchObject({ total: 300 })
  vi.advanceTimersByTime(60_000)
  await view()
  await expect(
    owner.query(api.widgets.getViews, { widgetId })
  ).resolves.toMatchObject({ total: 301 })
})

test("legacy counters keep their total and week without inventing earlier history", async () => {
  vi.useFakeTimers()
  const today = Date.UTC(2027, 0, 1)
  vi.setSystemTime(today)
  const { backend, owner, widgetId } = await setupViews()
  const days = [0, 5, 8, 0, 0, 1, 2].map((count, index) => ({
    day: today - (6 - index) * DAY,
    count,
  }))
  await backend.run((ctx) =>
    ctx.db.insert("widgetViews", {
      widgetId,
      minute: today / 60000,
      minuteCount: 2,
      total: 908,
      days,
    })
  )
  const read = () => owner.query(api.widgets.getViews, { widgetId })
  await backend.mutation(api.widgets.recordView, { widgetId })
  const upgraded = await read()
  expect(upgraded?.total).toBe(909)
  expect(upgraded?.days.map(({ count }) => count)).toEqual([
    0, 5, 8, 0, 0, 1, 3,
  ])
  expect(viewReport(today, 7, upgraded?.days ?? [])).toMatchObject({
    current: 17,
    previous: null,
    change: null,
  })
  const nextWeek = today + 7 * DAY
  vi.setSystemTime(nextWeek)
  await backend.mutation(api.widgets.recordView, { widgetId })
  const later = await read()
  expect(later?.total).toBe(910)
  expect(viewReport(nextWeek, 7, later?.days ?? [])).toMatchObject({
    current: 1,
    previous: 17,
  })
})

test("members can compare independent widgets through rename and deletion", async () => {
  const { backend, owner, projectId, widgetId } = await setupViews()
  const member = await signInAs(backend)
  await backend.run((ctx) =>
    ctx.db.insert("members", {
      projectId,
      userId: member.userId,
      role: "member",
    })
  )
  const second = await owner.mutation(api.widgets.create, {
    projectId,
    name: "Docs",
  })
  const read = (id: typeof widgetId) =>
    member.as.query(api.widgets.getViews, { widgetId: id })
  for (const id of [widgetId, second, second]) {
    await backend.mutation(api.widgets.recordView, { widgetId: id })
  }
  await owner.mutation(api.widgets.rename, { widgetId: second, name: "Guides" })
  expect((await read(widgetId))?.total).toBe(1)
  expect((await read(second))?.total).toBe(2)
  await owner.mutation(api.widgets.remove, { widgetId: second })
  expect(await read(second)).toBeNull()
  expect((await read(widgetId))?.total).toBe(1)
})

test("the first legacy week may include padding before the first view", async () => {
  const { backend, owner, widgetId } = await setupViews()
  const today = Math.floor(Date.now() / DAY) * DAY
  const days = [0, 0, 0, 0, 1, 0, 3].map((count, i) => ({
    day: today - (6 - i) * DAY,
    count,
  }))
  await backend.run((ctx) =>
    ctx.db.insert("widgetViews", {
      widgetId,
      total: 4,
      minute: 0,
      minuteCount: 0,
      days,
    })
  )
  const read = () => owner.query(api.widgets.getViews, { widgetId })
  expect(await read()).toEqual({ total: 4, days: days.slice(-3) })
  await backend.mutation(api.widgets.recordView, { widgetId })
  expect((await read())?.days.map(({ count }) => count)).toEqual([1, 0, 4])
})
