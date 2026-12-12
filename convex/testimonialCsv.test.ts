import { expect, test } from "vitest"

import { api } from "./_generated/api"
import { MAX_IMPORT_ROWS } from "./lib/collect"
import { acmeProject, only, setupBackend, signInAs } from "./test.setup"

const row = { customerName: "Sam", text: "Exactly what I needed.", rating: 4 }

test("only project members can import or export, and imports require permission", async () => {
  const backend = setupBackend()
  const { owner, projectId } = await acmeProject(backend)
  const member = await signInAs(backend)
  const args = { projectId, rows: [row], permissionConfirmed: true }
  const page = { projectId, cursor: null }
  for (const client of [backend, member.as]) {
    await expect(
      client.mutation(api.testimonials.importCsv, args)
    ).rejects.toThrow(/Not signed in|Project not found/)
    await expect(
      client.query(api.testimonials.exportPage, page)
    ).rejects.toThrow(/Not signed in|Project not found/)
  }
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
  await expect(
    member.as.mutation(api.testimonials.importCsv, {
      ...args,
      permissionConfirmed: false,
    })
  ).rejects.toThrow("permission")
  await member.as.mutation(api.testimonials.importCsv, args)
  expect(
    only((await member.as.query(api.testimonials.exportPage, page)).rows)
  ).toStrictEqual(row)
  const saved = await backend.run(async (ctx) =>
    only(await ctx.db.query("testimonials").take(2))
  )
  expect(saved).toMatchObject({
    ...row,
    status: "pending",
    manualEntry: { permissionConfirmedBy: member.userId },
  })
})

test("imports reject invalid or oversized batches without saving earlier rows", async () => {
  const backend = setupBackend()
  const { owner, projectId } = await acmeProject(backend)
  for (const invalid of [
    { text: "short" },
    { customerCompany: "x".repeat(101) },
    { rating: 1.5 },
    { customerName: " " },
  ]) {
    await expect(
      owner.as.mutation(api.testimonials.importCsv, {
        projectId,
        permissionConfirmed: true,
        rows: [row, { ...row, ...invalid }],
      })
    ).rejects.toThrow("Row 3")
  }
  for (const rows of [
    [],
    Array.from({ length: MAX_IMPORT_ROWS + 1 }, () => row),
  ]) {
    await expect(
      owner.as.mutation(api.testimonials.importCsv, {
        projectId,
        permissionConfirmed: true,
        rows,
      })
    ).rejects.toThrow("Import between")
  }
  await expect(
    backend.run(async (ctx) => ctx.db.query("testimonials").first())
  ).resolves.toBeNull()
})

test("export pages cover all project statuses without private metadata or another project's rows", async () => {
  const backend = setupBackend()
  const { owner, projectId } = await acmeProject(backend)
  const other = await owner.as.mutation(api.projects.create, {
    name: "Other",
    slug: "other",
  })
  const rows = Array.from({ length: 102 }, (_, i) => ({
    ...row,
    customerName: `Member ${i}`,
    customerCompany: "Studio",
    customerTitle: "Designer",
  }))
  await backend.run(async (ctx) => {
    await ctx.db.insert("testimonials", {
      ...row,
      projectId: other,
      status: "approved",
    })
    const statuses = ["approved", "archived", "pending"] as const
    for (const [i, entry] of rows.entries()) {
      await ctx.db.insert("testimonials", {
        ...entry,
        projectId,
        status: statuses[i % 3],
        manualEntry: {
          permissionConfirmedBy: owner.userId,
          source: "Private note",
        },
      })
    }
  })
  const first = await owner.as.query(api.testimonials.exportPage, {
    projectId,
    cursor: null,
  })
  expect(first.next).toBeTruthy()
  const last = await owner.as.query(api.testimonials.exportPage, {
    projectId,
    cursor: first.next,
  })
  expect(last.next).toBeNull()
  expect([...first.rows, ...last.rows]).toStrictEqual(rows.toReversed())
})
