import { defineSchema, defineTable } from "convex/server"
import { v } from "convex/values"

export const vRole = v.union(v.literal("owner"), v.literal("member"))

/** Pending until a member reviews it; only approved testimonials are public. */
export const vStatus = v.union(
  v.literal("pending"),
  v.literal("approved"),
  v.literal("archived")
)

export const submissionFields = {
  customerName: v.string(),
  customerCompany: v.optional(v.string()),
  customerTitle: v.optional(v.string()),
  rating: v.optional(v.number()),
  text: v.string(),
}

export const permissionStatus = v.union(
  v.literal("waiting"),
  v.literal("accepted"),
  v.literal("declined"),
  v.literal("canceled"),
  v.literal("expired")
)

export const widgetSettingsFields = {
  layout: v.union(
    v.literal("grid"),
    v.literal("list"),
    v.literal("carousel"),
    v.literal("single"),
    v.literal("masonry"),
    v.literal("badge")
  ),
  order: v.union(v.literal("newest"), v.literal("oldest")),
  theme: v.union(v.literal("light"), v.literal("dark"), v.literal("auto")),
  accentColor: v.string(),
  showRating: v.boolean(),
  showAvatar: v.boolean(),
}

export default defineSchema({
  users: defineTable({
    name: v.optional(v.string()),
    email: v.optional(v.string()),
    emailVerified: v.optional(v.boolean()),
    image: v.optional(v.string()),
    activeProjectId: v.optional(v.id("projects")),
    lastSignedInAt: v.optional(v.number()),
  }).index("by_email", ["email"]),

  projects: defineTable({
    name: v.string(),
    slug: v.string(),
    ownerId: v.id("users"),
    isCollecting: v.boolean(),
    submissionEmails: v.optional(v.boolean()),
    prompt: v.optional(v.string()),
  }).index("by_slug", ["slug"]),

  members: defineTable({
    projectId: v.id("projects"),
    userId: v.id("users"),
    role: vRole,
  })
    .index("by_user", ["userId"])
    .index("by_project_and_user", ["projectId", "userId"]),

  permissionRequests: defineTable({
    projectId: v.id("projects"),
    projectName: v.string(),
    requestedBy: v.id("users"),
    quote: v.object(submissionFields),
    source: v.optional(v.string()),
    terms: v.string(),
    token: v.optional(v.string()),
    expiresAt: v.number(),
    status: permissionStatus,
    respondedAt: v.optional(v.number()),
  })
    .index("by_project", ["projectId"])
    .index("by_token", ["token"]),

  testimonials: defineTable({
    projectId: v.id("projects"),
    ...submissionFields,
    avatarStorageId: v.optional(v.id("_storage")),
    customerConsent: v.optional(
      v.object({
        requestId: v.id("permissionRequests"),
        acceptedAt: v.number(),
        source: v.optional(v.string()),
      })
    ),
    manualEntry: v.optional(
      v.object({
        source: v.optional(v.string()),
        permissionConfirmedBy: v.id("users"),
      })
    ),
    status: vStatus,
    featured: v.optional(v.literal(true)),
  })
    .index("by_project", ["projectId"])
    .index("by_project_and_status", ["projectId", "status"])
    .index("by_project_status_featured", ["projectId", "status", "featured"])
    .index("by_avatar", ["avatarStorageId"]),

  testimonialTags: defineTable({
    projectId: v.id("projects"),
    testimonialId: v.id("testimonials"),
    tag: v.string(),
    status: vStatus,
    featured: v.optional(v.literal(true)),
    submittedAt: v.number(),
  })
    .index("by_testimonial", ["testimonialId"])
    .index("by_project_tag_status_featured_submitted", [
      "projectId",
      "tag",
      "status",
      "featured",
      "submittedAt",
    ]),

  widgets: defineTable({
    projectId: v.id("projects"),
    name: v.optional(v.string()),
    ...widgetSettingsFields,
    tagFilter: v.optional(v.string()),
  }).index("by_project", ["projectId"]),
})
