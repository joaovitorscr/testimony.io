import { ConvexError, v } from "convex/values"

import { internal } from "./_generated/api"
import type { Doc, Id } from "./_generated/dataModel"
import {
  internalMutation,
  internalQuery,
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server"
import { requireMember } from "./lib/access"
import { publishedCsv } from "./lib/sheetUrl"
import { sheetResult, submissionFields } from "./schema"
import { pendingSubmission } from "./testimonials"

export const experimental_reuseContext = true

const projectArgs = { projectId: v.id("projects") }
const hour = 60 * 60 * 1000

async function ownerSource(ctx: QueryCtx, projectId: Id<"projects">) {
  const { member, userId } = await requireMember(ctx, projectId)
  if (member.role !== "owner") {
    throw new ConvexError("Only the project owner can manage Google Sheets")
  }
  const source = await ctx.db
    .query("sheetSources")
    .withIndex("by_project", (q) => q.eq("projectId", projectId))
    .unique()
  return { source, userId }
}

export const settings = query({
  args: projectArgs,
  returns: v.union(
    v.null(),
    v.object({
      url: v.string(),
      enabled: v.boolean(),
      syncing: v.boolean(),
      nextSyncAt: v.optional(v.number()),
      lastResult: v.optional(sheetResult),
    })
  ),
  handler: async (ctx, { projectId }) => {
    const { source } = await ownerSource(ctx, projectId)
    return (
      source && {
        url: source.url,
        enabled: !!source.scheduled,
        syncing: !!source.runId,
        nextSyncAt: source.nextSyncAt,
        lastResult: source.lastResult,
      }
    )
  },
})

async function start(ctx: MutationCtx, id: Id<"sheetSources">) {
  const runId = crypto.randomUUID()
  await ctx.scheduler.runAfter(0, internal.sheetFeed.sync, { id, runId })
  const scheduled = await ctx.scheduler.runAfter(
    120_000,
    internal.sheets.wake,
    { id }
  )
  await ctx.db.patch("sheetSources", id, {
    scheduled,
    runId,
    nextSyncAt: undefined,
  })
}

export const enable = mutation({
  args: { ...projectArgs, url: v.string(), permissionConfirmed: v.boolean() },
  returns: v.null(),
  handler: async (ctx, { projectId, url, permissionConfirmed }) => {
    const { source, userId } = await ownerSource(ctx, projectId)
    if (source?.scheduled)
      throw new ConvexError("Disable sync before changing sheets.")
    if (!permissionConfirmed)
      throw new ConvexError("Confirm permission to publish every row.")
    const link = publishedCsv(url.trim())
    if (!link)
      throw new ConvexError("Paste the published Google Sheets CSV link.")
    const config = {
      projectId,
      url: link,
      permissionConfirmedBy: userId,
      confirmedAt: Date.now(),
    }
    const id = source?._id ?? (await ctx.db.insert("sheetSources", config))
    if (source)
      await ctx.db.patch("sheetSources", id, {
        ...config,
        lastResult: source.url === link ? source.lastResult : undefined,
      })
    await start(ctx, id)
    return null
  },
})

export const disable = mutation({
  args: projectArgs,
  returns: v.null(),
  handler: async (ctx, { projectId }) => {
    const { source } = await ownerSource(ctx, projectId)
    if (source?.scheduled) {
      await ctx.scheduler.cancel(source.scheduled)
      await ctx.db.patch("sheetSources", source._id, {
        scheduled: undefined,
        runId: undefined,
        nextSyncAt: undefined,
      })
    }
    return null
  },
})

export const syncNow = mutation({
  args: projectArgs,
  returns: v.null(),
  handler: async (ctx, { projectId }) => {
    const { source } = await ownerSource(ctx, projectId)
    if (!source?.scheduled) throw new ConvexError("Enable sync first.")
    if (source.runId) throw new ConvexError("A sync is already running.")
    await ctx.scheduler.cancel(source.scheduled)
    await start(ctx, source._id)
    return null
  },
})

async function complete(
  ctx: MutationCtx,
  id: Id<"sheetSources">,
  outcome: NonNullable<Doc<"sheetSources">["lastResult"]>["outcome"]
) {
  const at = Date.now()
  const nextSyncAt = at + hour
  const scheduled = await ctx.scheduler.runAt(
    nextSyncAt,
    internal.sheets.wake,
    { id }
  )
  await ctx.db.patch("sheetSources", id, {
    scheduled,
    nextSyncAt,
    runId: undefined,
    lastResult: { at, outcome },
  })
}

/** Each source has one timer, either the next import or recovery for a lost action. */
export const wake = internalMutation({
  args: { id: v.id("sheetSources") },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const source = await ctx.db.get("sheetSources", id)
    if (!source?.scheduled) return null
    if (source.runId) {
      await complete(ctx, id, { error: "Sync timed out. Try again." })
    } else {
      await start(ctx, id)
    }
    return null
  },
})

export const feed = internalQuery({
  args: { id: v.id("sheetSources"), runId: v.string() },
  returns: v.union(v.string(), v.null()),
  handler: async (ctx, { id, runId }) => {
    const source = await ctx.db.get("sheetSources", id)
    return source?.runId === runId ? source.url : null
  },
})

export const finish = internalMutation({
  args: {
    id: v.id("sheetSources"),
    runId: v.string(),
    result: v.union(
      v.object({ error: v.string() }),
      v.object({
        rows: v.array(
          v.object({ fingerprint: v.string(), row: v.object(submissionFields) })
        ),
      })
    ),
  },
  returns: v.null(),
  handler: async (ctx, { id, runId, result }) => {
    const source = await ctx.db.get("sheetSources", id)
    if (!source?.scheduled || source.runId !== runId) return null
    await ctx.scheduler.cancel(source.scheduled)
    const project = await ctx.db.get("projects", source.projectId)
    if (project?.ownerId !== source.permissionConfirmedBy) {
      await ctx.db.delete("sheetSources", id)
      return null
    }
    if ("error" in result) {
      await complete(ctx, id, result)
      return null
    }
    const { projectId, permissionConfirmedBy } = source
    let added = 0
    for (const { fingerprint, row } of result.rows) {
      const seen = await ctx.db
        .query("sheetImports")
        .withIndex("by_project_fingerprint", (q) =>
          q.eq("projectId", projectId).eq("fingerprint", fingerprint)
        )
        .unique()
      if (seen) continue
      const testimonialId = await ctx.db.insert("testimonials", {
        projectId,
        ...pendingSubmission(row),
        manualEntry: { source: "Google Sheets", permissionConfirmedBy },
      })
      await ctx.db.insert("sheetImports", {
        projectId,
        fingerprint,
        testimonialId,
      })
      added++
    }
    await complete(ctx, id, { added, skipped: result.rows.length - added })
    return null
  },
})
