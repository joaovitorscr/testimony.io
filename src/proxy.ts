import { api } from "@convex/_generated/api"
import { validHostname } from "@convex/lib/domain"
import { fetchQuery } from "convex/nextjs"
import { type NextRequest, NextResponse } from "next/server"

import { env } from "@/env"
import { convexAuthNextjsProxy, nextjsProxyRedirect } from "@/lib/convex-auth"
import { projectReturnPath } from "@/lib/project-url"

const PROJECT_BOOKMARKS = new Set([
  "/",
  "/testimonials",
  "/display",
  "/collect",
  "/account",
])

const appProxy = convexAuthNextjsProxy(
  async (request, { isAuthenticated, getToken }) => {
    const { pathname } = request.nextUrl
    const isAuthPage = pathname === "/sign-in"

    if (pathname.startsWith("/c/")) {
      return NextResponse.next()
    }

    const authed = await isAuthenticated()

    if (!isAuthPage && !authed) {
      const next = projectReturnPath(pathname + request.nextUrl.search)
      return nextjsProxyRedirect(
        request,
        next === "/" ? "/sign-in" : `/sign-in?next=${encodeURIComponent(next)}`
      )
    }
    if (isAuthPage && authed) {
      return nextjsProxyRedirect(
        request,
        projectReturnPath(request.nextUrl.searchParams.get("next"))
      )
    }
    if (
      PROJECT_BOOKMARKS.has(pathname) &&
      request.headers.get("sec-fetch-dest") === "document"
    ) {
      const token = await getToken()
      if (token) {
        const project = await fetchQuery(api.projects.current, {}, { token })
        const section = pathname === "/" ? "" : pathname
        return nextjsProxyRedirect(
          request,
          project
            ? `/projects/${project.slug}${section}${request.nextUrl.search}`
            : "/onboarding"
        )
      }
    }
    return NextResponse.next()
  }
)

const appHost = new URL(env.NEXT_PUBLIC_APP_URL).host
const noStore = { "Cache-Control": "private, no-store" }

function reject() {
  return new NextResponse(null, { status: 404, headers: noStore })
}

export default async function proxy(request: NextRequest) {
  const host = request.headers.get("host")?.toLowerCase()
  const { pathname } = request.nextUrl
  if (!host) return reject()
  if (
    host === appHost ||
    host === env.VERCEL_URL ||
    host === env.VERCEL_BRANCH_URL
  ) {
    if (pathname === "/hosted") return reject()
    if (/^\/sign-up(?:\/|$)/u.test(pathname))
      return nextjsProxyRedirect(request, "/sign-in" + request.nextUrl.search)
    if (
      /^\/(?:permission|auth|embed|wall|t|api\/v1|_next)(?:\/|$)|\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|js)$/u.test(
        pathname
      ) ||
      (!request.headers.has("cookie") &&
        (pathname === "/sign-in" || pathname.startsWith("/c/")))
    )
      return NextResponse.next()
    return appProxy(request)
  }

  if (
    !validHostname(host) ||
    !["GET", "HEAD"].includes(request.method) ||
    (pathname !== "/" && pathname !== "/wall")
  )
    return reject()
  const slug = await fetchQuery(api.domains.resolve, { hostname: host })
  if (!slug) return reject()

  const url = request.nextUrl.clone()
  url.pathname = "/hosted"
  url.search = ""
  const headers = new Headers({
    "x-project-slug": slug,
    "x-public-page": pathname,
  })
  return NextResponse.rewrite(url, { request: { headers }, headers: noStore })
}

export const config = { matcher: ["/((?!_next/static/).*)"] }
