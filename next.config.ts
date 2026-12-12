import type { NextConfig } from "next"

import "./src/env"

const config: NextConfig = {
  reactCompiler: true,
  typedRoutes: true,
  typescript: { ignoreBuildErrors: true },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "*.convex.cloud" }],
  },
}

export default config
