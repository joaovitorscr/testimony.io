import { api } from "@convex/_generated/api"
import { fetchQuery } from "convex/nextjs"
import { NextResponse } from "next/server"

import { convexAuthNextjsProxy, nextjsProxyRedirect } from "@/lib/convex-auth"
import { projectReturnPath } from "@/lib/project-url"

const PUBLIC_PREFIXES = ["/sign-in", "/sign-up", "/c/"]
const PROJECT_BOOKMARKS = new Set([
  "/",
  "/testimonials",
  "/display",
  "/collect",
  "/account",
])

function isPublic(pathname: string) {
  return PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix))
}

export default convexAuthNextjsProxy(
  async (request, { isAuthenticated, getToken }) => {
    const { pathname } = request.nextUrl
    const isAuthPage =
      pathname.startsWith("/sign-in") || pathname.startsWith("/sign-up")

    if (isPublic(pathname) && !isAuthPage) {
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

/**
 * Skip /auth handlers, the embed, wall, individual quotes and API,
 * Next internals, and static files. Public pages need the proxy only when
 * cookies could require a session refresh or redirect.
 */
export const config = {
  matcher: [
    "/((?!sign-in(?:/|$)|c/|permission(?:/|$)|auth(?:/|$)|embed/|wall/|t(?:/|$)|api/v1/|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|js)$).*)",
    { source: "/sign-in/:path*", has: [{ type: "header", key: "cookie" }] },
    { source: "/c/:slug", has: [{ type: "header", key: "cookie" }] },
  ],
}
