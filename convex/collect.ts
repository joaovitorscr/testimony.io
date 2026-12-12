import { HOUR, RateLimiter } from "@convex-dev/rate-limiter"
import { ConvexError, v } from "convex/values"

import { components, internal } from "./_generated/api"
import type { Id } from "./_generated/dataModel"
import { type MutationCtx, mutation, query } from "./_generated/server"
import { publicBranding } from "./branding"
import { findProject } from "./lib/access"
import { videoFile } from "./lib/video"
import { submissionFields, vThankYou } from "./schema"
import { emailConfig } from "./submissionEmails"
import { pendingSubmission } from "./testimonials"

export const experimental_reuseContext = true

/**
 * Public writes are throttled per project (Convex sees no IP address). Every
 * submission waits for review, so this bounds bot noise.
 */
const rateLimiter = new RateLimiter(components.rateLimiter, {
  submit: { kind: "token bucket", rate: 60, period: HOUR, capacity: 20 },
  video: { kind: "token bucket", rate: 20, period: HOUR, capacity: 5 },
  upload: { kind: "token bucket", rate: 60, period: HOUR, capacity: 20 },
})

const BUSY =
  "This form is getting a lot of submissions. Please try again in a few minutes."

async function requireCollectingProject(ctx: MutationCtx, slug: string) {
  const project = await findProject(ctx, slug)
  if (project === null) {
    throw new ConvexError("This page doesn't exist")
  }
  if (!project.isCollecting) {
    throw new ConvexError(
      `${project.name} isn't accepting testimonials right now`
    )
  }
  return project
}

async function limit(
  ctx: MutationCtx,
  name: "submit" | "upload" | "video",
  key: string
) {
  const { ok } = await rateLimiter.limit(ctx, name, { key })
  if (!ok) {
    throw new ConvexError(BUSY)
  }
}

/** Public: what the collection page at `/c/<slug>` shows. */
export const getForm = query({
  args: { slug: v.string() },
  handler: async (ctx, { slug }) => {
    const project = await findProject(ctx, slug)
    if (project === null) {
      return { status: "not-found" } as const
    }
    if (!project.isCollecting) {
      return { status: "paused", project: { name: project.name } } as const
    }
    return {
      branding: project.branding
        ? await publicBranding(ctx, project)
        : undefined,
      status: "ok",
      project: {
        name: project.name,
        prompt: project.prompt,
        guidedQuestions: project.guidedQuestions,
        ...(project.allowVideo && { allowVideo: true }),
      },
    } as const
  },
})

/** Public: an upload URL for the optional avatar, throttled per project. */
export const generateAvatarUploadUrl = mutation({
  args: { slug: v.string() },
  handler: async (ctx, { slug }) => {
    const project = await requireCollectingProject(ctx, slug)
    await limit(ctx, "upload", project._id)
    return ctx.storage.generateUploadUrl()
  },
})

const MAX_AVATAR_BYTES = 2 * 1024 * 1024

/** An avatar must be unused by other testimonials and project logos. */
async function requireFreshAvatar(ctx: MutationCtx, storageId: Id<"_storage">) {
  const file = await ctx.db.system.get("_storage", storageId)
  if (
    file === null ||
    file.size > MAX_AVATAR_BYTES ||
    file.contentType?.startsWith("image/") !== true
  ) {
    throw new ConvexError("Avatar must be an image under 2 MB")
  }
  const owner = await ctx.db
    .query("testimonials")
    .withIndex("by_avatar", (q) => q.eq("avatarStorageId", storageId))
    .first()
  const logo = await ctx.db
    .query("projects")
    .withIndex("by_logo", (q) => q.eq("branding.logoStorageId", storageId))
    .first()
  if (owner !== null || logo !== null) {
    throw new ConvexError("Please upload your picture again")
  }
}

/** Public: stores a testimonial as pending for the project's members to review. */
export const submit = mutation({
  args: {
    slug: v.string(),
    ...submissionFields,
    avatarStorageId: v.optional(v.id("_storage")),
    video: v.optional(
      v.object({
        type: v.string(),
        bytes: v.bytes(),
        permission: v.literal(true),
      })
    ),
    honeypot: v.optional(v.string()),
  },
  returns: v.union(v.null(), vThankYou),
  handler: async (ctx, args) => {
    const project = await requireCollectingProject(ctx, args.slug)
    const submission = pendingSubmission(args)
    if (args.honeypot !== undefined && args.honeypot !== "") {
      return null
    }
    if (args.avatarStorageId !== undefined) {
      await requireFreshAvatar(ctx, args.avatarStorageId)
    }
    await limit(ctx, "submit", project._id)

    let videoStorageId
    if (args.video) {
      if (!project.allowVideo)
        throw new ConvexError(
          "This form no longer accepts videos. Remove the video to continue."
        )
      await limit(ctx, "video", project._id)
      const video = videoFile(args.video.type, args.video.bytes)
      if (!video)
        throw new ConvexError("Choose a valid MP4 or WebM video up to 6 MB.")
      videoStorageId = await ctx.storage.store(video)
    }

    const testimonialId = await ctx.db.insert("testimonials", {
      projectId: project._id,
      ...submission,
      avatarStorageId: args.avatarStorageId,
      videoStorageId,
    })
    await ctx
      .runMutation(internal.webhooks.enqueue, {
        projectId: project._id,
        testimonialId,
        type: "testimonial.submitted",
      })
      .catch(() => console.error("Could not queue submission webhook"))
    if (project.submissionEmails !== false && emailConfig()) {
      await ctx.scheduler.runAfter(0, internal.submissionEmails.notifyOwner, {
        testimonialId,
      })
    }
    return project.thankYou ?? null
  },
})
