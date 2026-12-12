import { vEmailId } from "@convex-dev/resend"
import { defineSchema, defineTable } from "convex/server"
import { v } from "convex/values"

import { lastAttempt } from "./lib/delivery"

export const vRole = v.union(v.literal("owner"), v.literal("member"))

/** Pending until a member reviews it; only approved testimonials are public. */
export const vStatus = v.union(
  v.literal("pending"),
  v.literal("approved"),
  v.literal("archived")
)

export const vThankYou = v.object({
  heading: v.optional(v.string()),
  message: v.optional(v.string()),
  link: v.optional(v.object({ label: v.string(), url: v.string() })),
})

export const submissionFields = {
  customerName: v.string(),
  customerCompany: v.optional(v.string()),
  customerTitle: v.optional(v.string()),
  rating: v.optional(v.number()),
  text: v.string(),
}

export const sheetResult = v.object({
  at: v.number(),
  outcome: v.union(
    v.object({ added: v.number(), skipped: v.number() }),
    v.object({ error: v.string() })
  ),
})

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

export const viewDays = v.array(
  v.object({ day: v.number(), count: v.number() })
)

export const dnsRecord = v.object({
  type: v.union(v.literal("A"), v.literal("CNAME"), v.literal("TXT")),
  name: v.string(),
  value: v.string(),
})

export const domainStatus = v.union(
  v.literal("ownership"),
  v.literal("dns"),
  v.literal("active"),
  v.literal("error"),
  v.literal("removing")
)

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
    branding: v.optional(
      v.object({
        logoStorageId: v.optional(v.id("_storage")),
        accentColor: v.optional(v.string()),
      })
    ),
    isCollecting: v.boolean(),
    allowVideo: v.optional(v.boolean()),
    thankYou: v.optional(vThankYou),
    submissionEmails: v.optional(v.boolean()),
    guidedQuestions: v.optional(v.array(v.string())),
    prompt: v.optional(v.string()),
  })
    .index("by_slug", ["slug"])
    .index("by_logo", ["branding.logoStorageId"]),

  domains: defineTable({
    projectId: v.id("projects"),
    hostname: v.string(),
    proof: v.string(),
    status: domainStatus,
    records: v.array(dnsRecord),
    attachedTo: v.optional(v.string()),
    startedAt: v.optional(v.number()),
  })
    .index("by_project", ["projectId"])
    .index("by_hostname", ["hostname"]),

  webhooks: defineTable({
    projectId: v.id("projects"),
    url: v.string(),
    secret: v.string(),
    lastAttempt: v.optional(lastAttempt),
  }).index("by_project", ["projectId"]),

  campaigns: defineTable({
    projectId: v.id("projects"),
    permissionConfirmedBy: v.id("users"),
    projectName: v.string(),
    sendAt: v.number(),
    remaining: v.array(v.string()),
    pending: v.array(
      v.object({
        recipientId: v.id("campaignRecipients"),
        emailId: vEmailId,
      })
    ),
    accepted: v.number(),
    failed: v.number(),
    skipped: v.number(),
    canceled: v.number(),
    step: v.number(),
  }).index("by_project", ["projectId"]),

  campaignRecipients: defineTable({
    projectId: v.id("projects"),
    addressHash: v.bytes(),
    token: v.string(),
    optedOut: v.boolean(),
  })
    .index("by_project_and_hash", ["projectId", "addressHash"])
    .index("by_token", ["token"]),

  members: defineTable({
    projectId: v.id("projects"),
    userId: v.id("users"),
    role: vRole,
  })
    .index("by_user", ["userId"])
    .index("by_project_and_user", ["projectId", "userId"]),

  sheetSources: defineTable({
    projectId: v.id("projects"),
    url: v.string(),
    permissionConfirmedBy: v.id("users"),
    confirmedAt: v.number(),
    scheduled: v.optional(v.id("_scheduled_functions")),
    runId: v.optional(v.string()),
    nextSyncAt: v.optional(v.number()),
    lastResult: v.optional(sheetResult),
  }).index("by_project", ["projectId"]),

  sheetImports: defineTable({
    projectId: v.id("projects"),
    fingerprint: v.string(),
    testimonialId: v.id("testimonials"),
  }).index("by_project_fingerprint", ["projectId", "fingerprint"]),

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
    videoStorageId: v.optional(v.id("_storage")),
    customerConsent: v.optional(
      v.object({
        requestId: v.id("permissionRequests"),
        acceptedAt: v.number(),
        source: v.optional(v.string()),
      })
    ),
    manualEntry: v.optional(
      v.object({
        via: v.optional(v.literal("googleSheets")),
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

  widgetViews: defineTable({
    widgetId: v.id("widgets"),
    total: v.number(),
    days: viewDays,
    minute: v.number(),
    minuteCount: v.number(),
  }).index("by_widget", ["widgetId"]),
})
