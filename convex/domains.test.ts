import { afterEach, expect, test, vi } from "vitest"

import { api, internal } from "./_generated/api"
import { acmeProject, setupBackend, signInAs } from "./test.setup"

const txt = vi.hoisted(() => vi.fn<() => Promise<string[][]>>())
vi.mock("node:dns/promises", () => ({
  Resolver: class {
    resolveTxt = txt
  },
}))

const hostname = "reviews.example.com"
const projectIdOnVercel = "prj_fixture"
const domain = {
  name: hostname,
  apexName: "example.com",
  projectId: projectIdOnVercel,
  verified: true,
}
const config = {
  configuredBy: "CNAME",
  misconfigured: false,
  recommendedCNAME: [
    { rank: 2, value: "other.example.net" },
    { rank: 1, value: "project.example.net." },
  ],
  recommendedIPv4: [{ rank: 1, value: ["192.0.2.1"] }],
}

async function setup() {
  vi.stubEnv("DOMAIN_VERCEL_TOKEN", "fake")
  vi.stubEnv("DOMAIN_VERCEL_PROJECT_ID", projectIdOnVercel)
  vi.stubEnv("DOMAIN_VERCEL_TEAM_ID", "team_fixture")
  vi.stubEnv("SITE_URL", "https://app.example.org,https://preview.example.org")
  const transport = vi.fn<(url: URL, init: RequestInit) => Promise<Response>>()
  vi.stubGlobal("fetch", transport)
  const backend = setupBackend()
  const { owner, projectId } = await acmeProject(backend)
  const settings = async () =>
    (await owner.as.query(api.domains.settings, { projectId })).domain
  const add = async (host = hostname) => {
    await owner.as.mutation(api.domains.add, { projectId, hostname: host })
    const proof = (await settings())?.records[0].value
    if (!proof) throw new Error("Expected a TXT record")
    txt.mockResolvedValue([[proof]])
    return proof
  }
  const update = (remove = false) =>
    owner.as.action(api.domainProvider.update, { projectId, remove })
  const resolve = (host = hostname) =>
    backend.query(api.domains.resolve, { hostname: host })
  return {
    owner,
    projectId,
    backend,
    settings,
    add,
    update,
    resolve,
    transport,
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})

test("only the owner can read a challenge, reserve, check or remove a domain", async () => {
  expect.hasAssertions()
  const { backend, projectId, transport, add } = await setup()
  const member = await signInAs(backend)
  await backend.run((ctx) =>
    ctx.db.insert("members", {
      userId: member.userId,
      role: "member",
      projectId,
    })
  )
  await add()
  for (const actor of [backend, member.as, (await signInAs(backend)).as]) {
    const denied = /Not signed in|Project not found|Only the project owner/
    await expect(
      actor.query(api.domains.settings, { projectId })
    ).rejects.toThrow(denied)
    await expect(
      actor.mutation(api.domains.add, { projectId, hostname })
    ).rejects.toThrow(denied)
    for (const remove of [false, true]) {
      await expect(
        actor.action(api.domainProvider.update, { projectId, remove })
      ).rejects.toThrow(denied)
    }
  }
  expect(txt).not.toHaveBeenCalled()
  expect(transport).not.toHaveBeenCalled()
})

test("disabled without credentials and refuses malformed or reserved hosts", async () => {
  expect.hasAssertions()
  const { add, owner, projectId, resolve } = await setup()
  for (const host of [
    "https://example.com",
    "*.example.com",
    "user@example.com",
    "a..test",
    "localhost",
    "1.2.3.4",
    "[::1]",
    "a.test:80",
    "a.test/path",
    "-bad.test",
    "app.example.org",
    "PREVIEW.example.org",
    "another.vercel.app",
  ]) {
    await expect(add(host)).rejects.toThrow(/public hostname/)
  }
  vi.stubEnv("DOMAIN_VERCEL_TOKEN", "")
  expect(await owner.as.query(api.domains.settings, { projectId })).toEqual({
    enabled: false,
    domain: null,
  })
  await expect(add()).rejects.toThrow(/disabled/)
  expect(await resolve()).toBeNull()
})

test("unique normalized reservations and fresh proof on reassignment", async () => {
  expect.hasAssertions()
  const { backend, owner, add, update, resolve, transport } = await setup()
  const proof = await add("  REVIEWS.EXAMPLE.COM  ")
  const projectId = await owner.as.mutation(api.projects.create, {
    name: "Beta",
    slug: "beta",
  })
  const bind = () => owner.as.mutation(api.domains.add, { projectId, hostname })
  await expect(add("other.example.com")).rejects.toThrow(/Remove your current/)
  await expect(bind()).rejects.toThrow(/already in use/)
  expect(await resolve()).toBeNull()
  await update(true)
  await bind()
  txt.mockResolvedValue([[proof]])
  await owner.as.action(api.domainProvider.update, { projectId, remove: false })
  expect(await backend.query(api.domains.resolve, { hostname })).toBeNull()
  expect(transport).not.toHaveBeenCalled()
})

test("requires exact TXT, Vercel verification and configured DNS, then rechecks", async () => {
  expect.hasAssertions()
  const { add, update, resolve, settings, transport } = await setup()
  const proof = await add()
  txt.mockResolvedValueOnce([[proof + "-other"]])
  await update()
  expect(txt).toHaveBeenCalledWith("_testimony." + hostname)
  expect(transport).not.toHaveBeenCalled()
  txt.mockResolvedValue([[proof.slice(0, 8), proof.slice(8)]])
  const pending = {
    ...domain,
    verified: false,
    verification: [
      { type: "TXT", domain: "_vercel.example.com", value: "challenge" },
    ],
  }
  transport
    .mockResolvedValueOnce(Response.json(pending))
    .mockResolvedValueOnce(new Response(null, { status: 400 }))
    .mockResolvedValueOnce(Response.json(config))
  await update()
  expect(
    transport.mock.calls.map(([url, init]) => [init.method, url.href])
  ).toEqual([
    [
      "POST",
      "https://api.vercel.com/v10/projects/prj_fixture/domains?teamId=team_fixture",
    ],
    [
      "POST",
      "https://api.vercel.com/v9/projects/prj_fixture/domains/reviews.example.com/verify?teamId=team_fixture",
    ],
    [
      "GET",
      "https://api.vercel.com/v6/domains/reviews.example.com/config?projectIdOrName=prj_fixture&teamId=team_fixture",
    ],
  ])
  expect(await settings()).toEqual({
    hostname,
    status: "dns",
    records: [
      { type: "TXT", name: "_testimony." + hostname, value: proof },
      { type: "CNAME", name: hostname, value: "project.example.net." },
      { type: "TXT", name: "_vercel.example.com", value: "challenge" },
    ],
  })
  expect(await resolve()).toBeNull()
  transport
    .mockResolvedValueOnce(Response.json(pending))
    .mockResolvedValueOnce(Response.json(domain))
    .mockResolvedValueOnce(Response.json({ ...config, misconfigured: true }))
  await update()
  expect(await resolve()).toBeNull()
  transport
    .mockResolvedValueOnce(Response.json(domain))
    .mockResolvedValueOnce(Response.json(config))
  await update()
  expect(await resolve()).toBe("acme")
  transport
    .mockResolvedValueOnce(Response.json(domain))
    .mockResolvedValueOnce(Response.json({ ...config, configuredBy: "dns-01" }))
  await update()
  expect(await resolve()).toBeNull()
  transport
    .mockResolvedValueOnce(Response.json(domain))
    .mockResolvedValueOnce(Response.json(config))
  await update()
  expect(await resolve()).toBe("acme")
  expect(await resolve("other.example.com")).toBeNull()
  txt.mockResolvedValue([])
  await update()
  expect(await resolve()).toBeNull()
})

test("apex A record, immediate suspension and retryable provider cleanup", async () => {
  expect.hasAssertions()
  const { add, update, resolve, settings, transport } = await setup()
  await add("example.com")
  transport
    .mockResolvedValueOnce(Response.json({ ...domain, name: "example.com" }))
    .mockResolvedValueOnce(Response.json(config))
  await update()
  expect((await settings())?.records[1]).toEqual({
    type: "A",
    name: "example.com",
    value: "192.0.2.1",
  })
  expect(await resolve("example.com")).toBe("acme")
  transport.mockResolvedValueOnce(new Response(null, { status: 500 }))
  await expect(update(true)).rejects.toThrow(/Retry removal/)
  expect(await resolve("example.com")).toBeNull()
  await expect(update()).rejects.toThrow(/Finish removing/)
  transport.mockResolvedValueOnce(new Response(null, { status: 404 }))
  await update(true)
  expect(transport.mock.calls.at(-1)?.[1].method).toBe("DELETE")
  expect(await settings()).toBeNull()
})

test("never deletes a pre-existing Vercel domain or races a pending update", async () => {
  expect.hasAssertions()
  const { owner, projectId, add, update, resolve, transport } = await setup()
  await add()
  transport.mockResolvedValueOnce(new Response(null, { status: 409 }))
  await expect(update()).rejects.toThrow(/Couldn’t verify/)
  expect(await resolve()).toBeNull()
  await update(true)
  expect(transport).toHaveBeenCalledTimes(1)
  await add()
  await owner.as.mutation(internal.domains.begin, { projectId, remove: false })
  await expect(update(true)).rejects.toThrow(/in progress/)
})
