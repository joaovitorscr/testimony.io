import {
  paginationOptsValidator,
  paginationResultValidator,
} from "convex/server"
import { ConvexError, v } from "convex/values"

import { internal } from "./_generated/api"
import type { Doc } from "./_generated/dataModel"
import {
  internalMutation,
  mutation,
  query,
  type QueryCtx,
} from "./_generated/server"
import { requireMember } from "./lib/access"
import { permissionStatus, submissionFields } from "./schema"
import { pendingSubmission, privateSource } from "./testimonials"

export const experimental_reuseContext = true

const WEEK = 7 * 24 * 60 * 60 * 1000
const requestId = v.id("permissionRequests")
const preview = {
  projectName: v.string(),
  quote: v.object(submissionFields),
  terms: v.string(),
  expiresAt: v.number(),
}

export const create = mutation({
  args: {
    projectId: v.id("projects"),
    ...submissionFields,
    source: v.optional(v.string()),
  },
  returns: requestId,
  handler: async (ctx, args) => {
    const { projectId } = args
    const { userId } = await requireMember(ctx, projectId)
    const project = await ctx.db.get("projects", projectId)
    if (!project) throw new ConvexError("Project not found")

    const { status: _status, ...quote } = pendingSubmission(args)
    const expiresAt = Date.now() + WEEK
    const id = await ctx.db.insert("permissionRequests", {
      projectId,
      requestedBy: userId,
      projectName: project.name,
      quote,
      source: privateSource(args.source),
      terms: `I give ${project.name} permission to publish the testimonial and details shown above on its website.`,
      token: crypto.randomUUID(),
      status: "waiting",
      expiresAt,
    })
    await ctx.scheduler.runAt(expiresAt, internal.permissionRequests.expire, {
      id,
    })
    return id
  },
})

function statusOf(request: Doc<"permissionRequests">) {
  return request.status === "waiting" && request.expiresAt <= Date.now()
    ? "expired"
    : request.status
}

/** Invalidate live subscriptions at expiry, even when nobody uses the link. */
export const expire = internalMutation({
  args: { id: requestId },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const request = await ctx.db.get("permissionRequests", id)
    if (request?.status === "waiting" && statusOf(request) === "expired") {
      await ctx.db.patch("permissionRequests", id, {
        status: "expired",
        token: undefined,
      })
    }
    return null
  },
})

export const list = query({
  args: {
    projectId: v.id("projects"),
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(
    v.object({
      _id: requestId,
      quote: v.object(submissionFields),
      expiresAt: v.number(),
      status: permissionStatus,
      token: v.optional(v.string()),
      respondedAt: v.optional(v.number()),
    })
  ),
  handler: async (ctx, { projectId, paginationOpts }) => {
    await requireMember(ctx, projectId)
    const result = await ctx.db
      .query("permissionRequests")
      .withIndex("by_project", (q) => q.eq("projectId", projectId))
      .order("desc")
      .paginate(paginationOpts)
    return {
      ...result,
      page: result.page.map((request) => {
        const status = statusOf(request)
        return {
          _id: request._id,
          quote: request.quote,
          expiresAt: request.expiresAt,
          status,
          token: status === "waiting" ? request.token : undefined,
          respondedAt: request.respondedAt,
        }
      }),
    }
  },
})

export const cancel = mutation({
  args: { id: requestId },
  returns: v.boolean(),
  handler: async (ctx, { id }) => {
    const request = await ctx.db.get("permissionRequests", id)
    if (!request) throw new ConvexError("Request not found")
    await requireMember(ctx, request.projectId)
    if (statusOf(request) !== "waiting") return false
    await ctx.db.patch("permissionRequests", id, {
      status: "canceled",
      token: undefined,
    })
    return true
  },
})

async function activeRequest(ctx: QueryCtx, token: string) {
  if (token.length !== 36) return null
  const request = await ctx.db
    .query("permissionRequests")
    .withIndex("by_token", (q) => q.eq("token", token))
    .unique()
  if (!request || statusOf(request) !== "waiting") return null
  return (await ctx.db.get("projects", request.projectId)) ? request : null
}

export const get = query({
  args: { token: v.string() },
  returns: v.union(v.null(), v.object(preview)),
  handler: async (ctx, { token }) => {
    const request = await activeRequest(ctx, token)
    if (!request) return null
    const { projectName, quote, terms, expiresAt } = request
    return { projectName, quote, terms, expiresAt }
  },
})

export const respond = mutation({
  args: {
    token: v.string(),
    decision: v.union(v.literal("accepted"), v.literal("declined")),
  },
  returns: v.boolean(),
  handler: async (ctx, { token, decision }) => {
    const request = await activeRequest(ctx, token)
    if (!request) return false
    const respondedAt = Date.now()
    if (decision === "accepted") {
      await ctx.db.insert("testimonials", {
        projectId: request.projectId,
        ...request.quote,
        status: "pending",
        customerConsent: {
          requestId: request._id,
          acceptedAt: respondedAt,
          source: request.source,
        },
      })
    }
    await ctx.db.patch("permissionRequests", request._id, {
      token: undefined,
      status: decision,
      respondedAt,
    })
    return true
  },
})
