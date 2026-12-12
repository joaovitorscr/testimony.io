import { NextRequest, NextResponse } from "next/server"
import { beforeEach, expect, test, vi } from "vitest"

import proxy from "./proxy"

const { resolve, auth } = vi.hoisted(() => ({
  resolve:
    vi.fn<
      (_query: unknown, args: { hostname: string }) => Promise<string | null>
    >(),
  auth: vi.fn(() => new Response("dashboard")),
}))

vi.mock("convex/nextjs", () => ({ fetchQuery: resolve }))
vi.mock("@/env", () => ({
  env: {
    NEXT_PUBLIC_APP_URL: "https://app.example.org",
    VERCEL_URL: "build.vercel.app",
  },
}))
vi.mock("@/lib/convex-auth", () => ({
  convexAuthNextjsProxy: () => auth,
  nextjsProxyRedirect: () =>
    NextResponse.redirect("https://app.example.org/sign-in"),
}))

const customer = "reviews.example.com"
function request(host: string, path: string, method = "GET") {
  return proxy(
    new NextRequest("https://server.test" + path, {
      method,
      headers: {
        host,
        "x-forwarded-host": "app.example.org",
        "x-project-slug": "injected",
        "x-public-page": "/wall",
        cookie: "__convexAuthJWT=fake",
        authorization: "Bearer fake",
      },
    })
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  resolve.mockImplementation(async (_, { hostname }) =>
    hostname === customer
      ? "acme"
      : hostname === "reviews.example.net"
        ? "beta"
        : null
  )
})

test("routes only verified hosts, replacing untrusted headers without forwarding cookies", async () => {
  expect.hasAssertions()
  for (const [host, path, slug] of [
    [customer, "/", "acme"],
    ["reviews.example.net", "/wall", "beta"],
    [customer.toUpperCase(), "/wall", "acme"],
  ]) {
    const response = await request(host, path + "?slug=other")
    expect(response.headers.get("x-middleware-rewrite")).toBe(
      "https://server.test/hosted"
    )
    expect(response.headers.get("x-middleware-request-x-project-slug")).toBe(
      slug
    )
    expect(response.headers.get("x-middleware-request-x-public-page")).toBe(
      path
    )
    expect(
      response.headers.get("x-middleware-override-headers")?.split(",").sort()
    ).toEqual(["x-project-slug", "x-public-page"])
    expect(response.headers.get("cache-control")).toContain("no-store")
    expect(response.headers.has("set-cookie")).toBe(false)
  }
  expect(auth).not.toHaveBeenCalled()
  resolve.mockResolvedValue(null)
  expect((await request(customer, "/")).status).toBe(404)
})

test("unknown hosts, alternate slugs, dashboard, auth, API and writes fail closed", async () => {
  expect.hasAssertions()
  for (const path of [
    "/wall/other",
    "/c/acme",
    "/c/other",
    "/projects/acme",
    "/account",
    "/auth/signin",
    "/auth/signout",
    "/auth/refresh",
    "/sign-up",
    "/sign-in",
    "/api/v1/widgets/other",
    "/api/v1/unsubscribe",
    "/hosted",
    "/_next/image",
    "/embed.js",
  ]) {
    const response = await request(customer, path)
    expect(response.status).toBe(404)
    expect(response.headers.has("set-cookie")).toBe(false)
    expect(response.headers.get("cache-control")).toContain("no-store")
  }
  for (const host of [
    "unknown.example.com",
    "fake.vercel.app",
    "app.example.org:8443",
    "app.example.org,evil.example.org",
  ]) {
    expect((await request(host, "/")).status).toBe(404)
  }
  expect((await request(customer, "/", "POST")).status).toBe(404)
  expect((await request(customer, "/wall", "HEAD")).status).toBe(200)
  expect(auth).not.toHaveBeenCalled()
})

test("canonical and exact preview hosts keep dashboard and public routes", async () => {
  expect.hasAssertions()
  for (const host of ["app.example.org", "build.vercel.app"]) {
    for (const path of [
      "/wall/acme",
      "/api/v1/unsubscribe",
      "/auth/signin",
      "/embed/widget",
      "/api/v1/widgets/id",
      "/permission",
    ]) {
      expect((await request(host, path)).headers.get("x-middleware-next")).toBe(
        "1"
      )
    }
    expect((await request(host, "/hosted")).status).toBe(404)
    expect(await (await request(host, "/projects/acme")).text()).toBe(
      "dashboard"
    )
  }
  expect(auth).toHaveBeenCalledTimes(2)
  expect(resolve).not.toHaveBeenCalled()
})
