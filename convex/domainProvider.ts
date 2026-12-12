"use node"

import { Resolver } from "node:dns/promises"

import { ConvexError, v } from "convex/values"
import { z } from "zod"

import { internal } from "./_generated/api"
import type { Doc } from "./_generated/dataModel"
import { action, env } from "./_generated/server"

async function hasProof(host: string, proof: string) {
  const resolver = new Resolver({ timeout: 3000, tries: 2 })
  try {
    const answers = await resolver.resolveTxt("_testimony." + host)
    return answers.some((parts) => parts.join("") === proof)
  } catch (error) {
    if (
      error instanceof Error &&
      "code" in error &&
      (error.code === "ENOTFOUND" || error.code === "ENODATA")
    )
      return false
    throw error
  }
}

const domainResponse = z.object({
  name: z.string(),
  apexName: z.string(),
  projectId: z.string(),
  verified: z.boolean(),
  verification: z
    .array(
      z.object({ type: z.string(), domain: z.string(), value: z.string() })
    )
    .nullish(),
})

const configuration = z.object({
  configuredBy: z.enum(["A", "CNAME", "http", "dns-01"]).nullable(),
  misconfigured: z.boolean(),
  recommendedCNAME: z.array(
    z.object({ rank: z.number(), value: z.string().min(1) })
  ),
  recommendedIPv4: z.array(
    z.object({ rank: z.number(), value: z.array(z.ipv4()) })
  ),
})

function vercel(host: string) {
  const project = env.DOMAIN_VERCEL_PROJECT_ID
  const token = env.DOMAIN_VERCEL_TOKEN
  if (!project || !token) throw new Error("Missing Vercel configuration")
  const domains = "/projects/" + encodeURIComponent(project) + "/domains"
  const endpoint = "/v9" + domains + "/" + host
  async function request(path: string, method = "GET", body?: string) {
    const url = new URL(path, "https://api.vercel.com")
    if (env.DOMAIN_VERCEL_TEAM_ID)
      url.searchParams.set("teamId", env.DOMAIN_VERCEL_TEAM_ID)
    const response = await fetch(url, {
      method,
      body,
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    })
    if (
      !response.ok &&
      !(method === "DELETE" && response.status === 404) &&
      !(path.endsWith("/verify") && response.status === 400)
    )
      throw new Error("Vercel request failed")
    return response
  }

  return {
    async remove() {
      await request(endpoint, "DELETE")
    },
    async inspect(attached: boolean) {
      const response = attached
        ? await request(endpoint)
        : await request(
            "/v10" + domains,
            "POST",
            JSON.stringify({ name: host })
          )
      const domain = domainResponse.parse(await response.json())
      if (domain.name !== host || domain.projectId !== project)
        throw new Error("Unexpected project domain")
      return domain
    },
    async check(domain: z.infer<typeof domainResponse>) {
      let verified = domain.verified
      if (!verified) {
        const response = await request(endpoint + "/verify", "POST")
        if (response.ok)
          verified = z
            .object({ verified: z.boolean() })
            .parse(await response.json()).verified
      }
      const response = await request(
        "/v6/domains/" +
          host +
          "/config?projectIdOrName=" +
          encodeURIComponent(project)
      )
      const config = configuration.parse(await response.json())
      const routed =
        config.configuredBy !== null && config.configuredBy !== "dns-01"
      const apex = host === domain.apexName
      const value = apex
        ? config.recommendedIPv4.find((r) => r.rank === 1)?.value[0]
        : config.recommendedCNAME.find((r) => r.rank === 1)?.value
      if (!value) throw new Error("Missing DNS recommendation")
      const type = apex ? "A" : "CNAME"
      const records: Doc<"domains">["records"] = [{ type, name: host, value }]
      if (!verified) {
        const challenge = domain.verification?.find((r) => r.type === "TXT")
        if (!challenge) throw new Error("Missing verification challenge")
        records.push({
          type: "TXT",
          name: challenge.domain,
          value: challenge.value,
        })
      }
      return {
        status:
          verified && routed && !config.misconfigured
            ? ("active" as const)
            : ("dns" as const),
        records,
      }
    },
  }
}

export const update = action({
  args: { projectId: v.id("projects"), remove: v.boolean() },
  returns: v.union(
    v.null(),
    v.literal("active"),
    v.literal("ownership"),
    v.literal("dns")
  ),
  handler: async (
    ctx,
    args
  ): Promise<"active" | "ownership" | "dns" | null> => {
    const { id, hostname, proof, startedAt, attached } = await ctx.runMutation(
      internal.domains.begin,
      args
    )
    const operation = { id, startedAt, attached }
    try {
      const provider = vercel(hostname)
      if (args.remove) {
        if (attached) await provider.remove()
        return await ctx.runMutation(internal.domains.finish, {
          ...operation,
          status: null,
        })
      }
      if (!(await hasProof(hostname, proof))) {
        await ctx.runMutation(internal.domains.finish, {
          ...operation,
          status: "ownership",
        })
        return "ownership"
      }
      const domain = await provider.inspect(attached)
      operation.attached = true
      const result = await provider.check(domain)
      await ctx.runMutation(internal.domains.finish, {
        ...operation,
        ...result,
      })
      return result.status
    } catch {
      await ctx.runMutation(internal.domains.finish, {
        ...operation,
        status: args.remove ? "removing" : "error",
      })
      throw new ConvexError(
        args.remove
          ? "Routing stopped. Retry removal to disconnect the domain."
          : "Couldn’t verify this domain. Check your DNS and hosting setup, then retry."
      )
    }
  },
})
