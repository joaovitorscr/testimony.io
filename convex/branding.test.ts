import { describe, expect, test } from "vitest"

import { api } from "./_generated/api"
import { acmeProject, review, setupBackend, signInAs } from "./test.setup"

const logo = Uint8Array.from(
  atob(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="
  ),
  (value) => value.charCodeAt(0)
).buffer
const accentColor = "#2a56C8"

describe("collection branding", () => {
  test("only project members can read settings and publish branding", async () => {
    const backend = setupBackend()
    const { projectId, slug } = await acmeProject(backend)
    const member = await signInAs(backend)
    for (const client of [backend, member.as]) {
      await expect(
        client.query(api.branding.settings, { projectId })
      ).rejects.toThrow(/Not signed in|Project not found/u)
      await expect(
        client.mutation(api.branding.save, { projectId, logo, accentColor })
      ).rejects.toThrow(/Not signed in|Project not found/u)
    }

    await backend.run(async (ctx) =>
      ctx.db.insert("members", {
        projectId,
        userId: member.userId,
        role: "member",
      })
    )
    await expect(
      member.as.query(api.branding.settings, { projectId })
    ).resolves.toStrictEqual({ accentColor: null, logoUrl: null })
    await member.as.mutation(api.branding.save, {
      projectId,
      logo,
      accentColor,
    })
    const settings = await member.as.query(api.branding.settings, { projectId })
    expect(settings).toStrictEqual({ accentColor, logoUrl: expect.any(String) })
    await expect(
      backend.query(api.collect.getForm, { slug })
    ).resolves.toStrictEqual({
      status: "ok",
      project: expect.objectContaining({ name: "Acme" }),
      branding: settings,
    })
    await member.as.mutation(api.projects.updateCollection, {
      projectId,
      isCollecting: false,
    })
    await expect(
      backend.query(api.collect.getForm, { slug })
    ).resolves.toStrictEqual({
      status: "paused",
      project: { name: "Acme" },
    })
    await expect(
      member.as.query(api.branding.settings, { projectId })
    ).resolves.toStrictEqual(settings)
  })

  test("logo and accent can change independently, reset removes the file and restores defaults", async () => {
    const backend = setupBackend()
    const { projectId, owner, slug } = await acmeProject(backend)
    const original = await backend.query(api.collect.getForm, { slug })
    expect(original).not.toHaveProperty("branding")
    const getLogo = async () =>
      backend.run(
        async (ctx) =>
          (await ctx.db.get("projects", projectId))?.branding?.logoStorageId
      )
    await owner.as.mutation(api.branding.save, {
      projectId,
      logo,
      accentColor: null,
    })
    const first = await getLogo()
    if (!first) throw new Error("Missing logo")
    await owner.as.mutation(api.branding.save, { projectId, accentColor })
    expect(await getLogo()).toBe(first)
    await expect(
      backend.mutation(api.collect.submit, {
        ...review,
        avatarStorageId: first,
      })
    ).rejects.toThrow("upload your picture again")
    await owner.as.mutation(api.branding.save, { projectId, logo, accentColor })
    const second = await getLogo()
    if (!second) throw new Error("Missing replacement")
    expect(second).not.toBe(first)
    await expect(
      backend.run(async (ctx) => ctx.storage.getUrl(first))
    ).resolves.toBeNull()
    await owner.as.mutation(api.branding.save, {
      projectId,
      logo: null,
      accentColor: null,
    })
    await expect(
      backend.run(async (ctx) => ctx.storage.getUrl(second))
    ).resolves.toBeNull()
    await expect(
      backend.query(api.collect.getForm, { slug })
    ).resolves.toStrictEqual(original)
  })

  test("rejects invalid colors and images without publishing private files", async () => {
    const backend = setupBackend()
    const { owner, projectId, slug } = await acmeProject(backend)
    const privateFile = await backend.run(async (ctx) =>
      ctx.storage.store(new Blob([logo], { type: "image/png" }))
    )
    await backend.mutation(api.collect.submit, {
      ...review,
      avatarStorageId: privateFile,
    })
    const reference = { projectId, accentColor, logoStorageId: privateFile }
    await expect(
      owner.as.mutation(api.branding.save, reference)
    ).rejects.toThrow()
    for (const color of ["red", "#fff", "#12345678", "url(example)"]) {
      await expect(
        owner.as.mutation(api.branding.save, { projectId, accentColor: color })
      ).rejects.toThrow("hex color")
    }
    const tooWide = logo.slice(0)
    new DataView(tooWide).setUint32(16, 321)
    const oversized = new Uint8Array(512 * 1024 + 1)
    oversized.set(new Uint8Array(logo))
    oversized.set(new Uint8Array(logo.slice(-12)), oversized.length - 12)
    for (const invalid of [
      new TextEncoder().encode("<svg/>").buffer,
      tooWide,
      oversized.buffer,
    ]) {
      await expect(
        owner.as.mutation(api.branding.save, {
          projectId,
          accentColor,
          logo: invalid,
        })
      ).rejects.toThrow("Invalid logo")
    }
    await expect(
      backend.query(api.collect.getForm, { slug })
    ).resolves.not.toHaveProperty("branding")
    await expect(
      backend.run(async (ctx) => ctx.storage.getUrl(privateFile))
    ).resolves.not.toBeNull()
  })
})
