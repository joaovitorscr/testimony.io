import type { Metadata } from "next"

import { PermissionRequest } from "./permission-request"

export const metadata: Metadata = {
  title: "Testimonial permission",
  robots: { index: false, follow: false, noarchive: true },
  referrer: "no-referrer",
}

export default function PermissionPage() {
  return (
    <main className="mx-auto flex min-h-svh max-w-xl flex-col justify-center gap-6 px-5 py-12 [overflow-wrap:anywhere]">
      <PermissionRequest />
    </main>
  )
}
