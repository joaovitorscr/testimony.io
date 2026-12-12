import { v } from "convex/values"

export const webhookEvent = {
  projectId: v.id("projects"),
  testimonialId: v.id("testimonials"),
  type: v.union(
    v.literal("testimonial.submitted"),
    v.literal("testimonial.approved"),
    v.literal("testimonial.unpublished")
  ),
}

export const delivery = {
  ...webhookEvent,
  webhookId: v.id("webhooks"),
  id: v.string(),
  timestamp: v.string(),
  attempt: v.number(),
}

export const deliveryStatus = v.union(
  v.number(),
  v.literal("blocked"),
  v.literal("network")
)

export const lastAttempt = v.object({
  at: v.number(),
  type: webhookEvent.type,
  attempt: v.number(),
  status: deliveryStatus,
  retrying: v.boolean(),
})

export function webhookUrl(input: string) {
  if (
    input.length > 2048 ||
    !/^https:\/\/[^/]/i.test(input) ||
    /[\s\\#]/.test(input)
  )
    return null
  try {
    const url = new URL(input)
    const host = url.hostname
    if (
      url.username ||
      url.password ||
      url.port ||
      url.href.length > 2048 ||
      host.length > 253 ||
      !host.includes(".") ||
      !host
        .split(".")
        .every((label) =>
          /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)
        ) ||
      /\.(?:\d+|internal|local|localhost|lan|home|arpa)$/.test(host)
    )
      return null
    return url
  } catch {
    return null
  }
}
