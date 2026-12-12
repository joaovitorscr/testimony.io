"use node"

import { createHmac } from "node:crypto"
import { Resolver } from "node:dns/promises"
import { request } from "node:https"
import { BlockList, isIPv4 } from "node:net"

import { v } from "convex/values"

import { internal } from "./_generated/api"
import { internalAction } from "./_generated/server"
import { delivery, webhookUrl } from "./lib/delivery"

const blocked = new BlockList()
for (const [address, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["168.63.129.16", 32],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 3],
] as const)
  blocked.addSubnet(address, prefix)

/** Connect to the checked address directly, keeping the original host for TLS. */
async function post(target: string, secret: string, body: string) {
  const url = webhookUrl(target)
  if (!url) return "blocked" as const
  const resolver = new Resolver({ timeout: 2000, tries: 1 })
  const addresses = await resolver.resolve4(url.hostname)
  if (
    !addresses.length ||
    addresses.some((ip) => !isIPv4(ip) || blocked.check(ip))
  )
    return "blocked" as const

  const signature = createHmac("sha256", secret).update(body).digest("hex")
  return new Promise<number>((resolve, reject) => {
    const req = request(
      {
        hostname: addresses[0],
        servername: url.hostname,
        agent: false,
        method: "POST",
        path: url.pathname + url.search,
        signal: AbortSignal.timeout(5000),
        headers: {
          Host: url.hostname,
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(body),
          "Testimony-Signature": `v1=${signature}`,
        },
      },
      (response) => {
        resolve(response.statusCode ?? 500)
        response.destroy()
      }
    )
    req.on("error", reject)
    req.end(body)
  })
}

export const send = internalAction({
  args: delivery,
  returns: v.null(),
  handler: async (ctx, event) => {
    const payload = await ctx.runQuery(internal.webhooks.prepare, event)
    if (payload) {
      const status = await post(
        payload.url,
        payload.secret,
        payload.body
      ).catch(() => "network" as const)
      await ctx.runMutation(internal.webhooks.record, { event, status })
    }
    return null
  },
})
