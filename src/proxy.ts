import { NextResponse } from "next/server"

import { convexAuthNextjsProxy, nextjsProxyRedirect } from "@/lib/convex-auth"

const PUBLIC_PREFIXES = ["/sign-in", "/sign-up", "/c/"]

function isPublic(pathname: string) {
  return PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix))
}

export default convexAuthNextjsProxy(async (request, { isAuthenticated }) => {
  const { pathname } = request.nextUrl
  const isAuthPage =
    pathname.startsWith("/sign-in") || pathname.startsWith("/sign-up")

  if (isPublic(pathname) && !isAuthPage) {
    return NextResponse.next()
  }

  const authed = await isAuthenticated()

  if (!isAuthPage && !authed) {
    return nextjsProxyRedirect(request, "/sign-in")
  }
  if (isAuthPage && authed) {
    return nextjsProxyRedirect(request, "/testimonials")
  }
  return NextResponse.next()
})

/**
 * Skip /auth handlers, the public embed and API (cookie-free for CDN caching),
 * Next internals, and static files.
 */
export const config = {
  matcher: [
    "/((?!auth(?:/|$)|embed/|api/v1/|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|js)$).*)",
  ],
}
