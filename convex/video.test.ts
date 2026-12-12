import { expect, test } from "vitest"

import { api } from "./_generated/api"
import { VIDEO_BYTES, videoFile } from "./lib/video"
import { acmeProject, only, review, setupBackend, signInAs } from "./test.setup"

/** Two grey VP8 frames generated with ffmpeg's color source. */
const frames =
  "GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQJChYECGFOAZwEAAAAAAAHBEU2bdLpNu4tTq4QVSalmU6yBoU27i1OrhBZUrmtTrIHGTbuMU6uEElTDZ1OsggETTbuMU6uEHFO7a1OsggGr7AEAAAAAAABZAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVSalmoCrXsYMPQkBNgIRMYXZmV0GETGF2ZkSJiECPQAAAAAAAFlSua8iuAQAAAAAAAD/XgQFzxYgAAAAAAAAAAZyBACK1nIN1bmSIgQCGhVZfVlA4g4EBI+ODhB3NZQDgkLCBILqBIJqBAlWwhFW5gQESVMNn0HNzzWPAi2PFiAAAAAAAAAABZ8iYRaOHRU5DT0RFUkSHi0xhdmMgbGlidnB4Z8ihRaOIRFVSQVRJT05Eh5MwMDowMDowMS4wMDAwMDAwMDAAH0O2db7ngQCjooEAAIAwAgCdASogACAAAEcIhYWIhYSIAgIAB5Eo2WD+aACjlYEB9ACxAQAFEKwAGAAYWC/0AAhwABxTu2uRu4+zgQC3iveBAfGCAWjwgQM="
const video = {
  type: "video/webm",
  bytes: Uint8Array.from(atob(frames), (c) => c.charCodeAt(0)).buffer,
  permission: true,
} as const

async function enabled() {
  const backend = setupBackend()
  const { owner, projectId, slug } = await acmeProject(backend)
  await owner.as.mutation(api.projects.updateCollection, {
    projectId,
    allowVideo: true,
  })
  return { backend, owner, projectId, slug }
}

test("video needs an open form, member opt-in, a written quote and permission", async () => {
  const backend = setupBackend()
  const { owner, projectId, slug } = await acmeProject(backend)
  const outsider = await signInAs(backend)
  const submit = () =>
    backend.mutation(api.collect.submit, { ...review, video })
  await expect(submit()).rejects.toThrow("no longer accepts videos")
  await expect(
    outsider.as.mutation(api.projects.updateCollection, {
      projectId,
      allowVideo: true,
    })
  ).rejects.toThrow("Project not found")
  await backend.run(async (ctx) =>
    ctx.db.insert("members", {
      userId: outsider.userId,
      projectId,
      role: "member",
    })
  )
  await outsider.as.mutation(api.projects.updateCollection, {
    projectId,
    allowVideo: true,
  })
  await expect(
    backend.query(api.collect.getForm, { slug })
  ).resolves.toMatchObject({ project: { allowVideo: true } })
  await expect(
    backend.mutation(api.collect.submit, { ...review, video, text: "" })
  ).rejects.toThrow("Testimonial must")
  const noPermission = {
    ...review,
    video: { ...video, permission: false as never },
  }
  await expect(
    backend.mutation(api.collect.submit, noPermission)
  ).rejects.toThrow()
  await owner.as.mutation(api.projects.updateCollection, {
    projectId,
    isCollecting: false,
  })
  await expect(submit()).rejects.toThrow("isn't accepting")
  await expect(
    backend.run(async (ctx) => ctx.db.system.query("_storage").take(1))
  ).resolves.toEqual([])
})

test("only fresh size-limited videos are accepted and video throttling leaves text available", async () => {
  const { backend } = await enabled()
  expect(videoFile(video.type, new ArrayBuffer(VIDEO_BYTES + 1))).toBeNull()
  for (const invalid of [
    { ...video, type: "video/mp4" },
    { ...video, type: "image/png" },
    { ...video, bytes: new ArrayBuffer(64) },
  ]) {
    await expect(
      backend.mutation(api.collect.submit, { ...review, video: invalid })
    ).rejects.toThrow("valid MP4")
  }
  const file = await backend.run(async (ctx) =>
    ctx.storage.store(new Blob([video.bytes], { type: video.type }))
  )
  const claim = { ...review, videoStorageId: file }
  await expect(backend.mutation(api.collect.submit, claim)).rejects.toThrow()
  await expect(
    backend.mutation(api.collect.submit, { ...review, avatarStorageId: file })
  ).rejects.toThrow("Avatar")
  for (let i = 0; i < 5; i++)
    await backend.mutation(api.collect.submit, { ...review, video })
  await expect(
    backend.mutation(api.collect.submit, { ...review, video })
  ).rejects.toThrow("getting a lot")
  await expect(backend.mutation(api.collect.submit, review)).resolves.toBeNull()
  expect(
    await backend.run(async (ctx) => ctx.db.system.query("_storage").take(8))
  ).toHaveLength(6)
})

test("a copied URL checks moderation for every request, including ranges, and removal deletes the bytes", async () => {
  const { backend, projectId, owner, slug } = await enabled()
  await backend.mutation(api.collect.submit, { ...review, video })
  const row = only(
    (
      await owner.as.query(api.testimonials.list, {
        projectId,
        status: "pending",
        paginationOpts: { numItems: 1, cursor: null },
      })
    ).page
  )
  const id = row._id
  const path = `/video?id=${id}`
  const videoUrl = `https://test.convex.site${path}`
  expect(row.videoUrl).toBe(videoUrl)
  expect(row).not.toHaveProperty("videoStorageId")
  const request = { headers: { Range: "bytes=1-4" } }
  const status = async () => (await backend.fetch(path, request)).status
  const publicQuote = () => backend.query(api.testimonials.getPublic, { id })
  const wall = () => backend.query(api.widgets.getWall, { slug })
  const outsider = await signInAs(backend)
  expect((await outsider.as.fetch(path)).status).toBe(404)
  expect(await status()).toBe(404)
  expect(await publicQuote()).toBeNull()
  expect(await wall()).toMatchObject({ testimonials: [] })
  const preview = await owner.as.fetch(path)
  expect(preview.headers.get("Cache-Control")).toContain("no-store")
  expect(await preview.arrayBuffer()).toEqual(video.bytes)
  await owner.as.mutation(api.testimonials.setStatus, {
    id,
    status: "approved",
  })
  const result = await publicQuote()
  expect(result?.testimonial).toMatchObject({
    videoUrl,
    text: review.text,
    customerName: review.customerName,
  })
  expect(result?.testimonial).not.toHaveProperty("videoStorageId")
  expect(await wall()).toMatchObject({ testimonials: [result?.testimonial] })
  const range = await backend.fetch(path, request)
  expect(range.status).toBe(206)
  expect(range.headers.get("Content-Type")).toBe(video.type)
  expect(await range.arrayBuffer()).toEqual(video.bytes.slice(1, 5))
  const { rows } = await owner.as.query(api.testimonials.exportPage, {
    projectId,
    cursor: null,
  })
  expect(only(rows)).not.toHaveProperty("videoUrl")
  for (const next of ["pending", "archived"] as const) {
    await owner.as.mutation(api.testimonials.setStatus, { id, status: next })
    expect(await status()).toBe(404)
    expect(await publicQuote()).toBeNull()
    expect(await wall()).toMatchObject({ testimonials: [] })
    expect((await owner.as.fetch(path)).status).toBe(200)
  }
  await owner.as.mutation(api.testimonials.remove, { id })
  expect((await owner.as.fetch(path)).status).toBe(404)
  expect(
    await backend.run(async (ctx) => ctx.db.system.query("_storage").take(1))
  ).toEqual([])
})
