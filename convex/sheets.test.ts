import { afterEach, expect, test, vi } from "vitest"

import { api, internal } from "./_generated/api"
import { CSV_HEADER, MAX_CSV_BYTES } from "./lib/csv"
import { acmeProject, only, setupBackend, signInAs } from "./test.setup"

const url =
  "https://docs.google.com/spreadsheets/d/e/2PACX-example/pub?gid=0&single=true&output=csv"
const download =
  "https://doc-0g-b4-sheets.googleusercontent.com/pub/example?output=csv"
const first = '"We saved hours, every week.",Ada,Designer,Example,5'
const second = "The setup took minutes.,Sam,,,"
const csv = (...lines: string[]) =>
  new Response([CSV_HEADER, ...lines].join("\n"))
const redirect = (location: string) =>
  new Response(null, { status: 302, headers: { location } })

async function setup() {
  vi.useFakeTimers()
  const fetch = vi
    .fn<typeof globalThis.fetch>()
    .mockImplementation(async () => csv(first))
  vi.stubGlobal("fetch", fetch)
  const backend = setupBackend()
  const { owner, projectId } = await acmeProject(backend)
  const project = { projectId }
  const config = { projectId, url, permissionConfirmed: true }
  const settings = () => owner.as.query(api.sheets.settings, project)
  const enable = () => owner.as.mutation(api.sheets.enable, config)
  const sync = () => owner.as.mutation(api.sheets.syncNow, project)
  const disable = () => owner.as.mutation(api.sheets.disable, project)
  const preview = (link = url) =>
    owner.as.action(api.sheetFeed.preview, { projectId, url: link })
  const saved = () =>
    backend.run((ctx) => ctx.db.query("testimonials").take(10))
  const advance = async (ms = 10) => {
    await vi.advanceTimersByTimeAsync(ms)
    await backend.finishInProgressScheduledFunctions()
  }
  return {
    backend,
    owner,
    project,
    config,
    settings,
    enable,
    disable,
    sync,
    fetch,
    preview,
    saved,
    advance,
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

test("only owners may inspect or fetch a feed and permission is required", async () => {
  const { backend, owner, project, config, fetch, settings } = await setup()
  const member = await signInAs(backend)
  await backend.run((ctx) =>
    ctx.db.insert("members", {
      ...project,
      userId: member.userId,
      role: "member",
    })
  )
  for (const client of [backend, (await signInAs(backend)).as, member.as]) {
    const denied = /Not signed in|Project not found|Only the project owner/
    await expect(client.query(api.sheets.settings, project)).rejects.toThrow(
      denied
    )
    await expect(
      client.action(api.sheetFeed.preview, { ...project, url })
    ).rejects.toThrow(denied)
    await expect(client.mutation(api.sheets.enable, config)).rejects.toThrow(
      denied
    )
    await expect(client.mutation(api.sheets.syncNow, project)).rejects.toThrow(
      denied
    )
    await expect(client.mutation(api.sheets.disable, project)).rejects.toThrow(
      denied
    )
  }
  await expect(
    owner.as.mutation(api.sheets.enable, {
      ...config,
      permissionConfirmed: false,
    })
  ).rejects.toThrow("permission")
  await expect(
    owner.as.mutation(api.sheets.enable, {
      ...config,
      url: "https://example.com",
    })
  ).rejects.toThrow("published")
  expect(await settings()).toBeNull()
  expect(fetch).not.toHaveBeenCalled()
})

test("only published CSV links and bounded Sheets download redirects are fetched", async () => {
  const { preview, fetch, saved } = await setup()
  for (const link of [
    url.replace("https:", "http:"),
    url.replace("docs.", "user@docs."),
    url.replace(".com/", ".com.evil.test/"),
    url.replace(".com/", ".com:8443/"),
    url.replace("/pub?", "/edit?"),
    url.replace("csv", "html"),
    url + "#tab",
    url + "&output=html",
    url + "&other=value",
    download,
  ])
    await expect(preview(link)).rejects.toThrow("published")
  expect(fetch).not.toHaveBeenCalled()
  for (const target of [
    "https://127.0.0.1/",
    "https://accounts.google.com/",
    download.replace(".com/", ".com.evil.test/"),
    download.replace("https:", "http:"),
    download.replace("doc-", "user@doc-"),
    download.replace("/pub/", "/other/"),
    download.replace(".com/", ".com:8000/"),
  ]) {
    fetch.mockClear().mockResolvedValueOnce(redirect(target))
    await expect(preview()).rejects.toThrow("Publish")
    expect(fetch).toHaveBeenCalledExactlyOnceWith(
      url,
      expect.objectContaining({ redirect: "manual" })
    )
  }
  fetch.mockClear().mockImplementation(async () => redirect(download))
  await expect(preview()).rejects.toThrow("Publish")
  expect(fetch).toHaveBeenCalledTimes(4)
  fetch
    .mockResolvedValueOnce(redirect(download))
    .mockResolvedValueOnce(csv(first))
  expect(await preview(url.replace("gid=0&single=true&", ""))).toBe(1)
  expect(await saved()).toEqual([])
  fetch.mockResolvedValueOnce(
    new Response("Sign in", {
      headers: { "content-type": "text/html; charset=utf-8" },
    })
  )
  await expect(preview()).rejects.toThrow("Publish")
  fetch.mockResolvedValueOnce(new Response(new Uint8Array(MAX_CSV_BYTES + 1)))
  await expect(preview()).rejects.toThrow("2 MiB")
})

test("hourly and manual syncs skip repeats, preserve reviews and record private provenance", async () => {
  const { backend, owner, settings, enable, sync, fetch, saved, advance } =
    await setup()
  fetch.mockResolvedValueOnce(csv(first, second, first))
  await enable()
  await expect(sync()).rejects.toThrow("already running")
  await expect(enable()).rejects.toThrow("Disable")
  await advance()
  expect((await settings())?.lastResult?.outcome).toEqual({
    added: 2,
    skipped: 1,
  })
  const [ada, sam] = await saved()
  expect(ada).toMatchObject({
    status: "pending",
    manualEntry: {
      source: "Google Sheets",
      permissionConfirmedBy: owner.userId,
    },
  })
  await owner.as.mutation(api.testimonials.setStatus, {
    id: ada._id,
    status: "approved",
  })
  await owner.as.mutation(api.testimonials.setStatus, {
    id: sam._id,
    status: "archived",
  })
  const page = await backend.query(api.testimonials.getPublic, { id: ada._id })
  expect(page?.testimonial.text).toBe(ada.text)
  expect(page?.testimonial).not.toHaveProperty("manualEntry")
  fetch.mockResolvedValueOnce(csv(second, first))
  await advance(3_600_000)
  await advance()
  expect((await settings())?.lastResult?.outcome).toEqual({
    added: 0,
    skipped: 2,
  })
  fetch.mockResolvedValueOnce(csv(first.replace("hours", "days")))
  await sync()
  await advance()
  expect(await saved()).toMatchObject([
    { ...ada, status: "approved" },
    { ...sam, status: "archived" },
    { status: "pending", text: "We saved days, every week." },
  ])
  await owner.as.mutation(api.testimonials.remove, { id: sam._id })
  fetch.mockResolvedValueOnce(csv(second))
  await sync()
  await advance()
  expect(await saved()).toHaveLength(2)
  expect((await settings())?.lastResult?.outcome).toEqual({
    added: 0,
    skipped: 1,
  })
})

test("failures save no partial rows, recover on schedule and can be retried manually", async () => {
  const { settings, enable, sync, disable, fetch, saved, advance } =
    await setup()
  fetch
    .mockResolvedValueOnce(csv(first, "invalid"))
    .mockRejectedValueOnce(new Error("private network details"))
  await enable()
  await advance()
  expect((await settings())?.lastResult?.outcome).toMatchObject({
    error: expect.stringContaining("Row 3"),
  })
  expect(await saved()).toEqual([])
  await advance(3_600_000)
  await advance()
  expect((await settings())?.lastResult?.outcome).toMatchObject({
    error: expect.stringContaining("Publish"),
  })
  await sync()
  await advance()
  expect((await settings())?.lastResult?.outcome).toEqual({
    added: 1,
    skipped: 0,
  })
  await disable()
  await expect(sync()).rejects.toThrow("Enable")
  await advance(3_600_000)
  expect(fetch).toHaveBeenCalledTimes(3)
  await enable()
  await advance()
  expect(await saved()).toHaveLength(1)
})

test("a disabled or replaced feed cannot commit a late result", async () => {
  const { backend, enable, disable, settings, saved, fetch, advance } =
    await setup()
  await enable()
  const source = await backend.run(async (ctx) =>
    only(await ctx.db.query("sheetSources").take(2))
  )
  if (!source.runId) throw new Error("Expected an active sync")
  await disable()
  await advance()
  expect(fetch).not.toHaveBeenCalled()
  await enable()
  await backend.mutation(internal.sheets.finish, {
    id: source._id,
    runId: source.runId,
    result: {
      rows: [
        {
          fingerprint: "old",
          row: { text: "An older testimonial.", customerName: "Ada" },
        },
      ],
    },
  })
  expect(await saved()).toEqual([])
  expect(await settings()).toMatchObject({ syncing: true })
})

test("an interrupted worker releases its slot and schedules another run", async () => {
  const { backend, enable, settings, advance, sync, saved } = await setup()
  await enable()
  await backend.run(async (ctx) => {
    const jobs = await ctx.db.system.query("_scheduled_functions").take(5)
    const worker = only(jobs.filter((job) => job.name === "sheetFeed:sync"))
    await ctx.scheduler.cancel(worker._id)
  })
  await advance(121_000)
  expect(await settings()).toMatchObject({
    syncing: false,
    lastResult: { outcome: { error: expect.stringContaining("timed out") } },
    nextSyncAt: expect.any(Number),
  })
  await sync()
  await advance()
  expect(await saved()).toHaveLength(1)
})
