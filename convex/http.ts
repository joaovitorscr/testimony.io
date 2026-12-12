import { httpRouter } from "convex/server"

import { internal } from "./_generated/api"
import { httpAction } from "./_generated/server"

const http = httpRouter()

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
}

http.route({
  path: "/video",
  method: "OPTIONS",
  handler: httpAction(
    async () =>
      new Response(null, {
        headers: {
          ...headers,
          "Access-Control-Allow-Headers": "Authorization, Range",
          "Access-Control-Allow-Methods": "GET",
        },
      })
  ),
})

http.route({
  path: "/video",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const id = new URL(request.url).searchParams.get("id")
    const key =
      id && (await ctx.runQuery(internal.testimonials.videoForPlayback, { id }))
    const file = key && (await ctx.storage.get(key))
    if (!file) return new Response(null, { status: 404, headers })
    const media = {
      ...headers,
      "Content-Type": file.type,
      "Accept-Ranges": "bytes",
    }
    const range = /^bytes=(\d+)-(\d*)$/u.exec(
      request.headers.get("Range") ?? ""
    )
    if (!range) return new Response(file, { headers: media })
    const start = Number(range[1])
    const end = Math.min(
      range[2] ? Number(range[2]) : file.size - 1,
      file.size - 1
    )
    if (start > end)
      return new Response(null, {
        status: 416,
        headers: { ...headers, "Content-Range": `bytes */${file.size}` },
      })
    return new Response(file.slice(start, end + 1), {
      status: 206,
      headers: {
        ...media,
        "Content-Range": `bytes ${start}-${end}/${file.size}`,
      },
    })
  }),
})

export default http
