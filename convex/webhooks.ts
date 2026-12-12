import { ConvexError, v } from "convex/values"

import { internal } from "./_generated/api"
import type { Id } from "./_generated/dataModel"
import {
  internalMutation,
  internalQuery,
  mutation,
  query,
  type QueryCtx,
} from "./_generated/server"
import { requireMember } from "./lib/access"
import {
  delivery,
  deliveryStatus,
  lastAttempt,
  webhookEvent,
  webhookUrl,
} from "./lib/delivery"

export const experimental_reuseContext = true

function findWebhook(ctx: QueryCtx, projectId: Id<"projects">) {
  return ctx.db
    .query("webhooks")
    .withIndex("by_project", (q) => q.eq("projectId", projectId))
    .unique()
}

async function ownerWebhook(ctx: QueryCtx, projectId: Id<"projects">) {
  const { member } = await requireMember(ctx, projectId)
  if (member.role !== "owner")
    throw new ConvexError("Only the project owner can manage webhooks")
  return findWebhook(ctx, projectId)
}

export const settings = query({
  args: { projectId: v.id("projects") },
  returns: v.union(
    v.null(),
    v.object({
      url: v.string(),
      secret: v.string(),
      lastAttempt: v.optional(lastAttempt),
    })
  ),
  handler: async (ctx, { projectId }) => {
    const hook = await ownerWebhook(ctx, projectId)
    return (
      hook && {
        url: hook.url,
        secret: hook.secret,
        lastAttempt: hook.lastAttempt,
      }
    )
  },
})

export const configure = mutation({
  args: { projectId: v.id("projects"), url: v.union(v.string(), v.null()) },
  returns: v.null(),
  handler: async (ctx, { projectId, url }) => {
    const current = await ownerWebhook(ctx, projectId)
    const endpoint = url === null ? null : webhookUrl(url.trim())
    if (url !== null && !endpoint)
      throw new ConvexError(
        "Enter a public HTTPS URL without credentials, a custom port or a fragment."
      )
    if (current?.url === endpoint?.href) return null
    if (current) await ctx.db.delete("webhooks", current._id)
    if (endpoint) {
      const secret = Array.from(
        crypto.getRandomValues(new Uint8Array(32)),
        (byte) => byte.toString(16).padStart(2, "0")
      ).join("")
      await ctx.db.insert("webhooks", { projectId, url: endpoint.href, secret })
    }
    return null
  },
})

export const enqueue = internalMutation({
  args: webhookEvent,
  returns: v.null(),
  handler: async (ctx, event) => {
    const hook = await findWebhook(ctx, event.projectId)
    if (hook) {
      await ctx.scheduler.runAfter(0, internal.webhookDelivery.send, {
        ...event,
        webhookId: hook._id,
        id: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
        attempt: 1,
      })
    }
    return null
  },
})

export const prepare = internalQuery({
  args: delivery,
  returns: v.union(
    v.null(),
    v.object({ url: v.string(), secret: v.string(), body: v.string() })
  ),
  handler: async (
    ctx,
    { webhookId, id, timestamp, type, projectId, testimonialId }
  ) => {
    const hook = await ctx.db.get("webhooks", webhookId)
    if (hook?.projectId !== projectId) return null
    const quote = await ctx.db.get("testimonials", testimonialId)
    if (quote && quote.projectId !== projectId) return null
    if (type === "testimonial.submitted" && (!quote || quote.manualEntry))
      return null
    if (type === "testimonial.approved" && quote?.status !== "approved")
      return null
    if (type === "testimonial.unpublished" && quote?.status === "approved")
      return null

    const testimonial =
      type === "testimonial.approved" && quote
        ? { id: testimonialId, text: quote.text, name: quote.customerName }
        : { id: testimonialId }
    return {
      url: hook.url,
      secret: hook.secret,
      body: JSON.stringify({
        version: 1,
        id,
        timestamp,
        type,
        projectId,
        testimonial,
      }),
    }
  },
})

const retryDelays = [60_000, 300_000]

export const record = internalMutation({
  args: { event: v.object(delivery), status: deliveryStatus },
  returns: v.null(),
  handler: async (ctx, { event, status }) => {
    const hook = await ctx.db.get("webhooks", event.webhookId)
    if (hook?.projectId !== event.projectId) return null
    const delay = retryDelays[event.attempt - 1]
    const retrying =
      delay !== undefined &&
      (status === "network" ||
        status === 408 ||
        status === 429 ||
        (typeof status === "number" && status >= 500))
    await ctx.db.patch("webhooks", hook._id, {
      lastAttempt: {
        at: Date.now(),
        type: event.type,
        status,
        attempt: event.attempt,
        retrying,
      },
    })
    if (retrying) {
      await ctx.scheduler.runAfter(delay, internal.webhookDelivery.send, {
        ...event,
        attempt: event.attempt + 1,
      })
    }
    return null
  },
})
