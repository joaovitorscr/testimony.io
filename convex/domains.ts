import { ConvexError, v } from "convex/values"

import type { Id } from "./_generated/dataModel"
import {
  env,
  internalMutation,
  mutation,
  query,
  type QueryCtx,
} from "./_generated/server"
import { requireMember } from "./lib/access"
import { validHostname } from "./lib/domain"
import { domainStatus, dnsRecord } from "./schema"

export const experimental_reuseContext = true

function configured() {
  return Boolean(
    env.DOMAIN_VERCEL_TOKEN && env.DOMAIN_VERCEL_PROJECT_ID && env.SITE_URL
  )
}

function allowed(host: string) {
  return (
    validHostname(host) &&
    !env.SITE_URL?.split(",").some(
      (origin) => new URL(origin.trim()).hostname === host
    )
  )
}

async function owned(ctx: QueryCtx, projectId: Id<"projects">) {
  const { member } = await requireMember(ctx, projectId)
  if (member.role !== "owner")
    throw new ConvexError("Only the project owner can manage domains")
  return ctx.db
    .query("domains")
    .withIndex("by_project", (q) => q.eq("projectId", projectId))
    .unique()
}

function binding(ctx: QueryCtx, hostname: string) {
  return ctx.db
    .query("domains")
    .withIndex("by_hostname", (q) => q.eq("hostname", hostname))
    .unique()
}

const project = { projectId: v.id("projects") }

export const settings = query({
  args: project,
  returns: v.object({
    enabled: v.boolean(),
    domain: v.union(
      v.null(),
      v.object({
        hostname: v.string(),
        status: domainStatus,
        records: v.array(dnsRecord),
      })
    ),
  }),
  handler: async (ctx, { projectId }) => {
    const domain = await owned(ctx, projectId)
    return {
      enabled: configured(),
      domain: domain && {
        hostname: domain.hostname,
        status: domain.status,
        records: [
          {
            type: "TXT" as const,
            name: "_testimony." + domain.hostname,
            value: domain.proof,
          },
          ...domain.records,
        ],
      },
    }
  },
})

export const add = mutation({
  args: { ...project, hostname: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    if (await owned(ctx, args.projectId))
      throw new ConvexError("Remove your current domain first.")
    if (!configured()) throw new ConvexError("Custom domains are disabled.")
    const hostname = args.hostname.trim().toLowerCase()
    if (!allowed(hostname))
      throw new ConvexError(
        "Enter a public hostname such as reviews.example.com, without a protocol or path."
      )
    if (await binding(ctx, hostname))
      throw new ConvexError("This hostname is already in use.")
    const proof = "testimony=" + crypto.randomUUID()
    await ctx.db.insert("domains", {
      projectId: args.projectId,
      hostname,
      proof,
      status: "ownership",
      records: [],
    })
    return null
  },
})

export const resolve = query({
  args: { hostname: v.string() },
  returns: v.union(v.null(), v.string()),
  handler: async (ctx, { hostname }) => {
    if (!configured() || !allowed(hostname)) return null
    const domain = await binding(ctx, hostname)
    if (
      domain?.status !== "active" ||
      domain.attachedTo !== env.DOMAIN_VERCEL_PROJECT_ID
    )
      return null
    return (await ctx.db.get("projects", domain.projectId))?.slug ?? null
  },
})

/** Serialize provider calls, allowing recovery after the action timeout. */
export const begin = internalMutation({
  args: { ...project, remove: v.boolean() },
  returns: v.object({
    id: v.id("domains"),
    hostname: v.string(),
    proof: v.string(),
    attached: v.boolean(),
    startedAt: v.number(),
  }),
  handler: async (ctx, { projectId, remove }) => {
    const domain = await owned(ctx, projectId)
    if (
      !domain ||
      !allowed(domain.hostname) ||
      !configured() ||
      (domain.attachedTo && domain.attachedTo !== env.DOMAIN_VERCEL_PROJECT_ID)
    )
      throw new ConvexError("Check the custom domain configuration.")
    const startedAt = Date.now()
    if (domain.startedAt && startedAt - domain.startedAt < 11 * 60 * 1000)
      throw new ConvexError("A domain update is in progress.")
    if (!remove && domain.status === "removing")
      throw new ConvexError("Finish removing this domain first.")
    await ctx.db.patch("domains", domain._id, {
      startedAt,
      status: remove ? "removing" : domain.status,
    })
    return {
      id: domain._id,
      hostname: domain.hostname,
      proof: domain.proof,
      attached: Boolean(domain.attachedTo),
      startedAt,
    }
  },
})

export const finish = internalMutation({
  args: {
    id: v.id("domains"),
    startedAt: v.number(),
    status: v.union(domainStatus, v.null()),
    records: v.optional(v.array(dnsRecord)),
    attached: v.boolean(),
  },
  returns: v.null(),
  handler: async (ctx, { id, startedAt, status, records, attached }) => {
    const domain = await ctx.db.get("domains", id)
    if (!domain || domain.startedAt !== startedAt) return null
    if (status === null) await ctx.db.delete("domains", id)
    else
      await ctx.db.patch("domains", id, {
        status,
        startedAt: undefined,
        records: records ?? domain.records,
        attachedTo: attached ? env.DOMAIN_VERCEL_PROJECT_ID : undefined,
      })
    return null
  },
})
