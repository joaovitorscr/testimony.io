import type { NextConfig } from "next"

import "./src/env"

const config: NextConfig = {
  reactCompiler: true,
  typedRoutes: true,
  typescript: { ignoreBuildErrors: true },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "*.convex.cloud" }],
  },
  async redirects() {
    return [
      { source: "/", destination: "/testimonials", permanent: false },
      { source: "/sign-up/:path*", destination: "/sign-in", permanent: false },
    ]
  },
}

export default config
