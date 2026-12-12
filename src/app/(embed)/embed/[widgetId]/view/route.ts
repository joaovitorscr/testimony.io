import { api } from "@convex/_generated/api"
import { fetchMutation } from "convex/nextjs"

export async function POST(
  request: Request,
  { params }: { params: Promise<{ widgetId: string }> }
) {
  const site = request.headers.get("sec-fetch-site")
  if (site && site !== "same-origin") {
    return new Response(null, { status: 403 })
  }

  const { widgetId } = await params
  await fetchMutation(api.widgets.recordView, { widgetId })
  return new Response(null, { status: 204 })
}
