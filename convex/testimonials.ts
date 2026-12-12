import { paginationOptsValidator } from "convex/server"
import { ConvexError, v } from "convex/values"

import { internal } from "./_generated/api"
import type { Doc, Id } from "./_generated/dataModel"
import {
  env,
  internalQuery,
  type MutationCtx,
  mutation,
  type QueryCtx,
  query,
} from "./_generated/server"
import { requireMember, trimToOptional } from "./lib/access"
import {
  COLLECT_LIMITS,
  importRowError,
  MAX_IMPORT_ROWS,
  submissionError,
  type Submission,
} from "./lib/collect"
import { submissionFields, vStatus } from "./schema"

export const experimental_reuseContext = true

const PUBLIC_LIMIT = 100
const submission = v.object(submissionFields)

export function pendingSubmission(args: Submission, rowNumber?: number) {
  const error = rowNumber ? importRowError(args) : submissionError(args)
  if (error) {
    throw new ConvexError(rowNumber ? `Row ${rowNumber}: ${error}` : error)
  }
  const { detail } = COLLECT_LIMITS
  return {
    customerName: args.customerName.trim(),
    customerCompany: trimToOptional(args.customerCompany, detail.max),
    customerTitle: trimToOptional(args.customerTitle, detail.max),
    rating: args.rating,
    text: args.text.trim(),
    status: "pending" as const,
  }
}

export function privateSource(value?: string) {
  const source = value?.trim() || undefined
  if (source && source.length > COLLECT_LIMITS.source.max) {
    throw new ConvexError(
      `Source must be at most ${COLLECT_LIMITS.source.max} characters`
    )
  }
  return source
}

export const addManual = mutation({
  args: {
    projectId: v.id("projects"),
    ...submissionFields,
    source: v.optional(v.string()),
    permissionConfirmed: v.boolean(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { userId } = await requireMember(ctx, args.projectId)
    if (!args.permissionConfirmed) {
      throw new ConvexError(
        "Confirm you have permission to publish this testimonial"
      )
    }
    const source = privateSource(args.source)
    await ctx.db.insert("testimonials", {
      projectId: args.projectId,
      ...pendingSubmission(args),
      manualEntry: { source, permissionConfirmedBy: userId },
    })
    return null
  },
})

export const importCsv = mutation({
  args: {
    projectId: v.id("projects"),
    rows: v.array(submission),
    permissionConfirmed: v.boolean(),
  },
  returns: v.null(),
  handler: async (ctx, { projectId, rows, permissionConfirmed }) => {
    const { userId } = await requireMember(ctx, projectId)
    if (!permissionConfirmed) {
      throw new ConvexError(
        "Confirm you have permission to publish every testimonial"
      )
    }
    if (!rows.length || rows.length > MAX_IMPORT_ROWS) {
      throw new ConvexError(
        `Import between 1 and ${MAX_IMPORT_ROWS} testimonials at a time`
      )
    }
    for (const [index, row] of rows.entries()) {
      await ctx.db.insert("testimonials", {
        projectId,
        ...pendingSubmission(row, index + 2),
        manualEntry: { permissionConfirmedBy: userId },
      })
    }
    return null
  },
})

export const exportPage = query({
  args: { projectId: v.id("projects"), cursor: v.union(v.string(), v.null()) },
  returns: v.object({
    rows: v.array(submission),
    next: v.union(v.string(), v.null()),
  }),
  handler: async (ctx, { projectId, cursor }) => {
    await requireMember(ctx, projectId)
    const result = await ctx.db
      .query("testimonials")
      .withIndex("by_project", (q) => q.eq("projectId", projectId))
      .order("desc")
      .paginate({ cursor, numItems: 100 })
    return {
      rows: result.page.map(
        ({ text, customerName, customerTitle, customerCompany, rating }) => ({
          text,
          customerName,
          customerTitle,
          customerCompany,
          rating,
        })
      ),
      next: result.isDone ? null : result.continueCursor,
    }
  },
})

const MAX_TAGS = 10

export function normalizeTag(value: string) {
  const tag = value.trim().replace(/\s+/gu, " ").toLowerCase()
  if (!tag || tag.includes(",") || tag.length > 32) {
    throw new ConvexError("Use 1–32 characters per tag, without commas")
  }
  return tag
}

function tagsFor(ctx: QueryCtx, id: Id<"testimonials">) {
  return ctx.db
    .query("testimonialTags")
    .withIndex("by_testimonial", (q) => q.eq("testimonialId", id))
    .take(MAX_TAGS)
}

/** Skip duplicate labels in the index, even when thousands of quotes share a tag. */
export const listTags = query({
  args: { projectId: v.id("projects"), after: v.optional(v.string()) },
  returns: v.object({ tags: v.array(v.string()), hasMore: v.boolean() }),
  handler: async (ctx, { projectId, after }) => {
    await requireMember(ctx, projectId)
    const tags: string[] = []
    let cursor = after ?? ""
    while (true) {
      const row = await ctx.db
        .query("testimonialTags")
        .withIndex("by_project_tag_status_featured_submitted", (q) =>
          q.eq("projectId", projectId).gt("tag", cursor)
        )
        .first()
      if (!row || tags.length === 50) {
        return { tags, hasMore: row !== null }
      }
      cursor = row.tag
      tags.push(cursor)
    }
  },
})

async function withMedia(ctx: QueryCtx, testimonial: Doc<"testimonials">) {
  const { videoStorageId, ...quote } = testimonial
  return {
    ...quote,
    ...(videoStorageId && {
      videoUrl: `${env.CONVEX_SITE_URL}/video?id=${testimonial._id}`,
    }),
    avatarUrl: testimonial.avatarStorageId
      ? await ctx.storage.getUrl(testimonial.avatarStorageId)
      : null,
  }
}

async function taggedApprovals(
  ctx: QueryCtx,
  projectId: Id<"projects">,
  tag: string,
  featured: true | undefined,
  direction: "asc" | "desc",
  limit: number
) {
  const matches = await ctx.db
    .query("testimonialTags")
    .withIndex("by_project_tag_status_featured_submitted", (q) =>
      q
        .eq("projectId", projectId)
        .eq("tag", tag)
        .eq("status", "approved")
        .eq("featured", featured)
    )
    .order(direction)
    .take(limit)
  const quotes = await Promise.all(
    matches.map(async ({ testimonialId }) =>
      ctx.db.get("testimonials", testimonialId)
    )
  )
  return quotes.filter(
    (quote): quote is Doc<"testimonials"> =>
      quote?.projectId === projectId && quote.status === "approved"
  )
}

async function publicTestimonial(
  ctx: QueryCtx,
  testimonial: Doc<"testimonials">
) {
  const { avatarUrl, videoUrl } = await withMedia(ctx, testimonial)
  return {
    _id: testimonial._id,
    _creationTime: testimonial._creationTime,
    customerName: testimonial.customerName,
    customerCompany: testimonial.customerCompany,
    customerTitle: testimonial.customerTitle,
    rating: testimonial.rating,
    text: testimonial.text,
    avatarUrl,
    ...(videoUrl && { videoUrl }),
  }
}

export const videoForPlayback = internalQuery({
  args: { id: v.string() },
  returns: v.union(v.id("_storage"), v.null()),
  handler: async (ctx, { id }) => {
    const key = ctx.db.normalizeId("testimonials", id)
    const quote = key && (await ctx.db.get("testimonials", key))
    if (!quote?.videoStorageId) return null
    if (quote.status !== "approved") {
      const member = await requireMember(ctx, quote.projectId).catch(() => null)
      if (!member) return null
    }
    return quote.videoStorageId
  },
})

export const getPublic = query({
  args: { id: v.string() },
  returns: v.union(
    v.null(),
    v.object({
      projectName: v.string(),
      testimonial: v.object({
        _id: v.id("testimonials"),
        _creationTime: v.number(),
        ...submissionFields,
        videoUrl: v.optional(v.string()),
        avatarUrl: v.union(v.string(), v.null()),
      }),
    })
  ),
  handler: async (ctx, { id }) => {
    const key = ctx.db.normalizeId("testimonials", id)
    const quote = key && (await ctx.db.get("testimonials", key))
    if (quote?.status !== "approved") return null

    const project = await ctx.db.get("projects", quote.projectId)
    if (!project) return null
    return {
      projectName: project.name,
      testimonial: await publicTestimonial(ctx, quote),
    }
  },
})

/** Approved testimonials as the public widget shows them, at most 100. */
export async function listPublic(
  ctx: QueryCtx,
  projectId: Id<"projects">,
  order: "newest" | "oldest",
  {
    limit = PUBLIC_LIMIT,
    tagFilter,
  }: { limit?: number; tagFilter?: string } = {}
) {
  const direction = order === "oldest" ? "asc" : "desc"
  const group = (featured: true | undefined, size: number) =>
    tagFilter
      ? taggedApprovals(ctx, projectId, tagFilter, featured, direction, size)
      : ctx.db
          .query("testimonials")
          .withIndex("by_project_status_featured", (q) =>
            q
              .eq("projectId", projectId)
              .eq("status", "approved")
              .eq("featured", featured)
          )
          .order(direction)
          .take(size)
  const testimonials = await group(true, limit)
  if (testimonials.length < limit) {
    testimonials.push(...(await group(undefined, limit - testimonials.length)))
  }
  return Promise.all(testimonials.map((quote) => publicTestimonial(ctx, quote)))
}

/** One review tab of the project, newest first. */
export const list = query({
  args: {
    projectId: v.id("projects"),
    status: vStatus,
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, { projectId, status, paginationOpts }) => {
    await requireMember(ctx, projectId)
    const result = await ctx.db
      .query("testimonials")
      .withIndex("by_project_and_status", (q) =>
        q.eq("projectId", projectId).eq("status", status)
      )
      .order("desc")
      .paginate(paginationOpts)
    return {
      ...result,
      page: await Promise.all(
        result.page.map(async (testimonial) => {
          const [quote, tags] = await Promise.all([
            withMedia(ctx, testimonial),
            tagsFor(ctx, testimonial._id),
          ])
          return { ...quote, tags: tags.map(({ tag }) => tag) }
        })
      ),
    }
  },
})

const COUNT_CAP = 100

/** Testimonials per status, each capped at 100 so the query stays cheap. */
export const counts = query({
  args: { projectId: v.id("projects") },
  handler: async (ctx, { projectId }) => {
    await requireMember(ctx, projectId)
    const count = async (status: Doc<"testimonials">["status"]) => {
      const rows = await ctx.db
        .query("testimonials")
        .withIndex("by_project_and_status", (q) =>
          q.eq("projectId", projectId).eq("status", status)
        )
        .take(COUNT_CAP)
      return rows.length
    }
    const [pending, approved, archived] = await Promise.all([
      count("pending"),
      count("approved"),
      count("archived"),
    ])
    return { pending, approved, archived, cap: COUNT_CAP }
  },
})

/** Approved testimonials as the widget shows them. Used by the preview. */
export const listApproved = query({
  args: {
    projectId: v.id("projects"),
    order: v.union(v.literal("newest"), v.literal("oldest")),
    tagFilter: v.optional(v.string()),
    snapshot: v.optional(v.boolean()),
  },
  handler: async (ctx, { projectId, order, tagFilter, snapshot }) => {
    await requireMember(ctx, projectId)
    return listPublic(ctx, projectId, order, {
      limit: snapshot ? 2 : PUBLIC_LIMIT,
      tagFilter: tagFilter === undefined ? undefined : normalizeTag(tagFilter),
    })
  },
})

async function getOwnedTestimonial(ctx: MutationCtx, id: Id<"testimonials">) {
  const testimonial = await ctx.db.get("testimonials", id)
  if (testimonial === null) {
    throw new ConvexError("Testimonial not found")
  }
  await requireMember(ctx, testimonial.projectId)
  return testimonial
}

export const setTags = mutation({
  args: { id: v.id("testimonials"), tags: v.array(v.string()) },
  returns: v.null(),
  handler: async (ctx, { id, tags }) => {
    const quote = await getOwnedTestimonial(ctx, id)
    const next = new Set(tags.map(normalizeTag))
    if (next.size > MAX_TAGS) {
      throw new ConvexError(`Use up to ${MAX_TAGS} tags per testimonial`)
    }
    for (const row of await tagsFor(ctx, id)) {
      if (!next.delete(row.tag)) {
        await ctx.db.delete("testimonialTags", row._id)
      }
    }
    for (const tag of next) {
      await ctx.db.insert("testimonialTags", {
        projectId: quote.projectId,
        testimonialId: id,
        tag,
        status: quote.status,
        featured: quote.featured,
        submittedAt: quote._creationTime,
      })
    }
    return null
  },
})

async function updateDisplay(
  ctx: MutationCtx,
  id: Id<"testimonials">,
  fields: Pick<Doc<"testimonials">, "status" | "featured">
) {
  await ctx.db.patch("testimonials", id, fields)
  for (const row of await tagsFor(ctx, id)) {
    await ctx.db.patch("testimonialTags", row._id, fields)
  }
}

export const setFeatured = mutation({
  args: { id: v.id("testimonials"), featured: v.boolean() },
  returns: v.null(),
  handler: async (ctx, { id, featured }) => {
    const testimonial = await getOwnedTestimonial(ctx, id)
    if (testimonial.status !== "approved") {
      throw new ConvexError("Only approved testimonials can be featured")
    }
    await updateDisplay(ctx, id, {
      status: testimonial.status,
      featured: featured ? true : undefined,
    })
    return null
  },
})

/** Moves a testimonial between pending, approved (public), and archived. */
export const setStatus = mutation({
  args: { id: v.id("testimonials"), status: vStatus },
  returns: v.null(),
  handler: async (ctx, { id, status }) => {
    const testimonial = await getOwnedTestimonial(ctx, id)
    await updateDisplay(ctx, id, {
      status,
      featured: status === "approved" ? testimonial.featured : undefined,
    })
    if ((testimonial.status === "approved") !== (status === "approved")) {
      await ctx
        .runMutation(internal.webhooks.enqueue, {
          projectId: testimonial.projectId,
          testimonialId: id,
          type:
            status === "approved"
              ? "testimonial.approved"
              : "testimonial.unpublished",
        })
        .catch(() => console.error("Could not queue moderation webhook"))
    }
    return null
  },
})

/** Deletes an archived testimonial and its media for good. */
export const remove = mutation({
  args: { id: v.id("testimonials") },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const testimonial = await getOwnedTestimonial(ctx, id)
    if (testimonial.status !== "archived") {
      throw new ConvexError("Archive the testimonial before deleting it")
    }
    if (testimonial.customerConsent) {
      await ctx.db.delete(
        "permissionRequests",
        testimonial.customerConsent.requestId
      )
    }
    if (testimonial.avatarStorageId) {
      await ctx.storage.delete(testimonial.avatarStorageId)
    }
    if (testimonial.videoStorageId)
      await ctx.storage.delete(testimonial.videoStorageId)
    for (const row of await tagsFor(ctx, id)) {
      await ctx.db.delete("testimonialTags", row._id)
    }
    await ctx.db.delete("testimonials", id)
    return null
  },
})
