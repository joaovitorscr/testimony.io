import { describe, expect, it } from "vitest"

import { projectReturnPath } from "./project-url"

describe("projectReturnPath", () => {
  it("keeps the requested workspace, section and filters after sign-in", () => {
    for (const path of [
      "/projects/acme-cloud",
      "/projects/acme-cloud/testimonials?status=approved",
      "/projects/solo/collect",
      "/projects/solo/display",
      "/projects/acme-cloud/settings",
      "/projects/solo/account",
    ]) {
      expect(projectReturnPath(path)).toBe(path)
    }
  })

  it("falls back to the default workspace for unrelated or invalid destinations", () => {
    for (const path of [
      null,
      "/sign-in",
      "https://example.com",
      "//example.com",
      "/projects/../account",
      "/projects/other/unknown",
    ]) {
      expect(projectReturnPath(path)).toBe("/")
    }
  })
})
