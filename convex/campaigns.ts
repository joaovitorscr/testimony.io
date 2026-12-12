import { Resend } from "@convex-dev/resend"
import { ConvexError, v } from "convex/values"

import { components, internal } from "./_generated/api"
import type { Doc, Id } from "./_generated/dataModel"
import {
  env,
  internalMutation,
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server"
import { requireMember } from "./lib/access"
import { invitation, recipientList } from "./lib/campaigns"
import { emailConfig } from "./submissionEmails"

export const experimental_reuseContext = true

const batchSize = 5
const pollInterval = 5000
const maxSteps = (30 * 60 * 1000) / pollInterval
const campaignId = v.id("campaigns")

function config() {
  return env.EMAIL_CAMPAIGNS === "true" ? emailConfig() : null
}

async function ownerProject(ctx: QueryCtx, projectId: Id<"projects">) {
  const { member, userId } = await requireMember(ctx, projectId)
  const project = await ctx.db.get("projects", projectId)
  if (member.role !== "owner" || project?.ownerId !== userId) {
    throw new ConvexError("Only the project owner can manage email campaigns")
  }
  return project
}

function latest(ctx: QueryCtx, projectId: Id<"projects">) {
  return ctx.db
    .query("campaigns")
    .withIndex("by_project", (q) => q.eq("projectId", projectId))
    .order("desc")
    .first()
}

function queued(campaign: Doc<"campaigns">) {
  return campaign.remaining.length + campaign.pending.length
}

export const overview = query({
  args: { projectId: v.id("projects") },
  returns: v.object({
    link: v.union(v.string(), v.null()),
    campaign: v.union(
      v.null(),
      v.object({
        id: campaignId,
        sendAt: v.number(),
        queued: v.number(),
        accepted: v.number(),
        failed: v.number(),
        skipped: v.number(),
        canceled: v.number(),
      })
    ),
  }),
  handler: async (ctx, { projectId }) => {
    const project = await ownerProject(ctx, projectId)
    const mail = config()
    const campaign = await latest(ctx, projectId)
    return {
      link: mail ? `${mail.origin}/c/${project.slug}` : null,
      campaign: campaign && {
        id: campaign._id,
        sendAt: campaign.sendAt,
        queued: queued(campaign),
        accepted: campaign.accepted,
        failed: campaign.failed,
        skipped: campaign.skipped,
        canceled: campaign.canceled,
      },
    }
  },
})

export const create = mutation({
  args: {
    projectId: v.id("projects"),
    recipients: v.string(),
    permissionConfirmed: v.boolean(),
    sendAt: v.optional(v.number()),
  },
  returns: campaignId,
  handler: async (ctx, args) => {
    const { projectId } = args
    const project = await ownerProject(ctx, projectId)
    if (!config()) throw new ConvexError("Email campaigns are disabled.")
    if (!project.isCollecting) throw new ConvexError("Collection is paused.")
    if (!args.permissionConfirmed)
      throw new ConvexError("Confirm permission to email every recipient.")
    const { emails, error } = recipientList(args.recipients)
    if (error) throw new ConvexError(error)
    const now = Date.now()
    const sendAt = args.sendAt ?? now
    if (
      !Number.isSafeInteger(sendAt) ||
      (args.sendAt !== undefined && sendAt <= now) ||
      sendAt > now + 365 * 86400000
    )
      throw new ConvexError("Choose a future time within the next year.")
    const current = await latest(ctx, projectId)
    if (current && queued(current))
      throw new ConvexError("A campaign is already queued.")
    const id = await ctx.db.insert("campaigns", {
      projectId,
      permissionConfirmedBy: project.ownerId,
      projectName: project.name,
      sendAt,
      remaining: emails,
      pending: [],
      accepted: 0,
      failed: 0,
      skipped: 0,
      canceled: 0,
      step: 0,
    })
    await ctx.scheduler.runAt(sendAt, internal.campaigns.processBatch, {
      id,
      step: 0,
    })
    return id
  },
})

async function recipient(
  ctx: MutationCtx,
  projectId: Id<"projects">,
  email: string
) {
  const addressHash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`${projectId}/${email}`)
  )
  const existing = await ctx.db
    .query("campaignRecipients")
    .withIndex("by_project_and_hash", (q) =>
      q.eq("projectId", projectId).eq("addressHash", addressHash)
    )
    .unique()
  if (existing) return existing
  const record = {
    projectId,
    addressHash,
    token: crypto.randomUUID(),
    optedOut: false,
  }
  const _id = await ctx.db.insert("campaignRecipients", record)
  return { ...record, _id }
}

/** Reconcile the bounded in-flight batch before releasing more work. */
async function reconcile(
  ctx: MutationCtx,
  campaign: Doc<"campaigns">,
  stop: boolean
) {
  const resend = new Resend(components.resend)
  const pending = []
  let { accepted, failed, canceled, skipped } = campaign
  for (const item of campaign.pending) {
    const status = await resend.status(ctx, item.emailId)
    if (
      !status ||
      status.failed ||
      status.bounced ||
      status.status === "failed" ||
      status.status === "bounced"
    ) {
      failed++
    } else if (status.status === "cancelled") {
      canceled++
    } else if (status.status !== "waiting" && status.status !== "queued") {
      accepted++
    } else if (
      stop ||
      (await ctx.db.get("campaignRecipients", item.recipientId))?.optedOut
    ) {
      await resend.cancelEmail(ctx, item.emailId)
      if (stop) canceled++
      else skipped++
    } else {
      pending.push(item)
    }
  }
  if (stop) canceled += campaign.remaining.length
  return {
    remaining: stop ? [] : campaign.remaining,
    pending,
    accepted,
    failed,
    canceled,
    skipped,
  }
}

export const processBatch = internalMutation({
  args: { id: campaignId, step: v.number() },
  returns: v.null(),
  handler: async (ctx, { id, step }) => {
    const campaign = await ctx.db.get("campaigns", id)
    if (
      !campaign ||
      !queued(campaign) ||
      campaign.step !== step ||
      campaign.sendAt > Date.now()
    )
      return null
    const project = await ctx.db.get("projects", campaign.projectId)
    const mail = config()
    if (
      !mail ||
      !project?.isCollecting ||
      project.ownerId !== campaign.permissionConfirmedBy ||
      step >= maxSteps
    ) {
      await ctx.db.patch("campaigns", id, await reconcile(ctx, campaign, true))
      return null
    }
    const state = await reconcile(ctx, campaign, false)
    const resend = new Resend(components.resend, {
      apiKey: mail.apiKey,
      testMode: false,
    })
    const batch = state.remaining.splice(0, batchSize - state.pending.length)
    for (const email of batch) {
      const contact = await recipient(ctx, project._id, email)
      if (contact.optedOut) {
        state.skipped++
        continue
      }
      const unsubscribe = `${mail.origin}/api/v1/unsubscribe#${contact.token}`
      const emailId = await resend.sendEmail(ctx, {
        from: mail.from,
        to: email,
        idempotencyKey: `campaign/${id}/${contact._id}`,
        ...invitation(
          campaign.projectName,
          `${mail.origin}/c/${project.slug}`,
          unsubscribe
        ),
      })
      state.pending.push({ emailId, recipientId: contact._id })
    }
    await ctx.db.patch("campaigns", id, { ...state, step: step + 1 })
    if (state.remaining.length || state.pending.length)
      await ctx.scheduler.runAfter(
        pollInterval,
        internal.campaigns.processBatch,
        {
          id,
          step: step + 1,
        }
      )
    return null
  },
})

export async function stopCampaign(
  ctx: MutationCtx,
  projectId: Id<"projects">
) {
  const campaign = await latest(ctx, projectId)
  if (campaign && queued(campaign)) {
    await ctx.db.patch(
      "campaigns",
      campaign._id,
      await reconcile(ctx, campaign, true)
    )
  }
}

export const cancel = mutation({
  args: { id: campaignId },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const campaign = await ctx.db.get("campaigns", id)
    if (!campaign) throw new ConvexError("Campaign not found")
    await ownerProject(ctx, campaign.projectId)
    if (queued(campaign))
      await ctx.db.patch("campaigns", id, await reconcile(ctx, campaign, true))
    return null
  },
})

export const unsubscribe = mutation({
  args: { token: v.string() },
  returns: v.boolean(),
  handler: async (ctx, { token }) => {
    if (token.length !== 36) return false
    const contact = await ctx.db
      .query("campaignRecipients")
      .withIndex("by_token", (q) => q.eq("token", token))
      .unique()
    if (!contact) return false
    if (contact.optedOut) return true
    await ctx.db.patch("campaignRecipients", contact._id, { optedOut: true })
    const campaign = await latest(ctx, contact.projectId)
    if (campaign?.pending.some((item) => item.recipientId === contact._id)) {
      await ctx.db.patch(
        "campaigns",
        campaign._id,
        await reconcile(ctx, campaign, false)
      )
    }
    return true
  },
})
