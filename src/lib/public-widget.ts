import { ConvexHttpClient } from "convex/browser"

import { env } from "@/env"

/** Cookie-free reads that revalidate with the public page rendering them. */
export function publicWidgetClient(revalidate: number) {
  return new ConvexHttpClient(env.NEXT_PUBLIC_CONVEX_URL, {
    fetch: async (input, init) =>
      fetch(input, { ...init, next: { revalidate } }),
  })
}
