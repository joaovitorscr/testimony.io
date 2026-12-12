import { Resend } from "@convex-dev/resend"
import { ConvexError, v } from "convex/values"

import { components } from "./_generated/api"
import type { Id } from "./_generated/dataModel"
import {
  env,
  internalMutation,
  mutation,
  query,
  type QueryCtx,
} from "./_generated/server"
import { requireMember } from "./lib/access"

export const experimental_reuseContext = true

export function emailConfig() {
  const apiKey = env.RESEND_API_KEY?.trim()
  const from = env.RESEND_FROM?.trim()
  const site = env.SITE_URL?.split(",")[0]?.trim()
  if (!apiKey || !from || !site) return null
  try {
    const { protocol, origin } = new URL(site)
    if (protocol === "https:" || protocol === "http:") {
      return { apiKey, from, origin }
    }
  } catch {
    return null
  }
  return null
}

async function requireOwner(ctx: QueryCtx, projectId: Id<"projects">) {
  const { member, userId } = await requireMember(ctx, projectId)
  if (member.role !== "owner") {
    throw new ConvexError("Only the project owner can manage submission emails")
  }
  return userId
}

export const settings = query({
  args: { projectId: v.id("projects") },
  returns: v.union(
    v.null(),
    v.object({ email: v.string(), enabled: v.boolean() })
  ),
  handler: async (ctx, { projectId }) => {
    const userId = await requireOwner(ctx, projectId)
    if (!emailConfig()) return null
    const owner = await ctx.db.get("users", userId)
    if (!owner?.emailVerified || !owner.email) return null
    const project = await ctx.db.get("projects", projectId)
    return (
      project && {
        email: owner.email,
        enabled: project.submissionEmails ?? true,
      }
    )
  },
})

export const setEnabled = mutation({
  args: { projectId: v.id("projects"), enabled: v.boolean() },
  returns: v.null(),
  handler: async (ctx, { projectId, enabled }) => {
    await requireOwner(ctx, projectId)
    await ctx.db.patch("projects", projectId, { submissionEmails: enabled })
    return null
  },
})

export const notifyOwner = internalMutation({
  args: { testimonialId: v.id("testimonials") },
  returns: v.null(),
  handler: async (ctx, { testimonialId }) => {
    const config = emailConfig()
    if (!config) return null
    const testimonial = await ctx.db.get("testimonials", testimonialId)
    if (
      testimonial?.status !== "pending" ||
      testimonial.manualEntry ||
      testimonial.customerConsent
    )
      return null
    const project = await ctx.db.get("projects", testimonial.projectId)
    if (!project || project.submissionEmails === false) return null
    const owner = await ctx.db.get("users", project.ownerId)
    if (!owner?.emailVerified || !owner.email) return null

    const workspace = `${config.origin}/projects/${project.slug}`
    const resend = new Resend(components.resend, {
      apiKey: config.apiKey,
      testMode: false,
    })
    await resend.sendEmail(ctx, {
      idempotencyKey: `submission/${testimonialId}`,
      from: config.from,
      to: owner.email,
      subject: `New testimonial for ${project.name.replace(/\s+/g, " ")}`,
      text: [
        "A new testimonial is ready for review.",
        `${workspace}/testimonials?status=pending`,
        `Turn off these emails in project settings: ${workspace}/settings`,
      ].join("\n\n"),
    })
    return null
  },
})
