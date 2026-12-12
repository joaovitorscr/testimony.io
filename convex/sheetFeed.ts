"use node"

import { createHash } from "node:crypto"

import { ConvexError, v } from "convex/values"

import { api, internal } from "./_generated/api"
import { action, internalAction } from "./_generated/server"
import type { Submission } from "./lib/collect"
import { MAX_CSV_BYTES, readCsv } from "./lib/csv"
import { publishedCsv } from "./lib/sheetUrl"

const unavailable =
  "Couldn’t read this sheet. Publish it to the web as CSV and try again."
const tooLarge = "Keep the published CSV at or below 2 MiB."

function isSheetDownload(url: URL) {
  return (
    url.protocol === "https:" &&
    !url.username &&
    !url.password &&
    !url.port &&
    !url.hash &&
    /^doc-[a-z0-9-]+-sheets\.googleusercontent\.com$/.test(url.hostname) &&
    url.pathname.startsWith("/pub/")
  )
}

async function download(link: string) {
  const signal = AbortSignal.timeout(15_000)
  let url = link
  for (let hop = 0; hop <= 3; hop++) {
    const response = await fetch(url, { redirect: "manual", signal })
    const location = response.headers.get("location")
    if ([301, 302, 303, 307, 308].includes(response.status) && location) {
      await response.body?.cancel()
      const target = new URL(location, url)
      if (!publishedCsv(target.href) && !isSheetDownload(target)) {
        throw new ConvexError(unavailable)
      }
      url = target.href
      continue
    }
    if (
      response.status !== 200 ||
      !response.body ||
      response.headers.get("content-type")?.startsWith("text/html")
    ) {
      await response.body?.cancel()
      throw new ConvexError(unavailable)
    }
    if (Number(response.headers.get("content-length")) > MAX_CSV_BYTES) {
      await response.body.cancel()
      throw new ConvexError(tooLarge)
    }
    const reader = response.body.getReader()
    const bytes = new Uint8Array(MAX_CSV_BYTES)
    let size = 0
    try {
      while (true) {
        const { value, done } = await reader.read()
        if (done) return new Blob([bytes.subarray(0, size)])
        size += value.length
        if (size > bytes.length) throw new ConvexError(tooLarge)
        bytes.set(value, size - value.length)
      }
    } finally {
      await reader.cancel()
    }
  }
  throw new ConvexError(unavailable)
}

async function readSheet(url: string) {
  const link = publishedCsv(url.trim())
  if (!link)
    throw new ConvexError("Paste the published Google Sheets CSV link.")
  const file = await download(link).catch((error: unknown) => {
    if (error instanceof ConvexError) throw error
    throw new ConvexError(unavailable)
  })
  try {
    return await readCsv(file)
  } catch (error) {
    throw new ConvexError(error instanceof Error ? error.message : unavailable)
  }
}

export const preview = action({
  args: { projectId: v.id("projects"), url: v.string() },
  returns: v.number(),
  handler: async (ctx, { projectId, url }): Promise<number> => {
    await ctx.runQuery(api.sheets.settings, { projectId })
    return (await readSheet(url)).length
  },
})

function fingerprint(row: Submission) {
  const values = [
    row.text,
    row.customerName,
    row.customerTitle,
    row.customerCompany,
    row.rating,
  ]
  return createHash("sha256").update(JSON.stringify(values)).digest("hex")
}

export const sync = internalAction({
  args: { id: v.id("sheetSources"), runId: v.string() },
  returns: v.null(),
  handler: async (ctx, { id, runId }): Promise<null> => {
    const url = await ctx.runQuery(internal.sheets.feed, { id, runId })
    if (!url) return null
    const result = await readSheet(url).then(
      (rows) => ({
        rows: rows.map((row) => ({ row, fingerprint: fingerprint(row) })),
      }),
      (error: unknown) => ({
        error: error instanceof ConvexError ? String(error.data) : unavailable,
      })
    )
    await ctx.runMutation(internal.sheets.finish, { id, runId, result })
    return null
  },
})
