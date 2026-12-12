import { readFile } from "node:fs/promises"

import { defineConfig } from "vitest/config"

export default defineConfig({
  resolve: { tsconfigPaths: true },
  plugins: [
    {
      name: "wasm-module",
      enforce: "pre",
      async load(id) {
        if (!id.endsWith(".wasm")) {
          return null
        }
        const base64 = await readFile(id, "base64")
        return `export default new WebAssembly.Module(Uint8Array.from(atob("${base64}"), (c) => c.charCodeAt(0)));`
      },
    },
  ],
  test: {
    environment: "edge-runtime",
    testTimeout: 10_000,
    unstubEnvs: true,
    forceRerunTriggers: [
      "**/package.json/**",
      "**/pnpm-lock.yaml",
      "**/vitest.config.*/**",
    ],
    include: [
      "convex/**/*.test.ts",
      "src/**/*.test.ts",
      "scripts/**/*.test.ts",
    ],
    server: {
      deps: {
        inline: ["convex-test", "@convex-dev/auth", "@phi-ag/argon2"],
      },
    },
    env: {
      CONVEX_CLOUD_URL: "https://test.convex.cloud",
      CONVEX_SITE_URL: "https://test.convex.site",
    },
  },
})
