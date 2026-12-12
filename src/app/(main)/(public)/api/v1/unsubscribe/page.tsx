import type { Metadata } from "next"

import { Unsubscribe } from "./unsubscribe"

export const metadata: Metadata = {
  title: "Unsubscribe from testimonial requests",
  robots: { index: false, follow: false, noarchive: true },
  referrer: "no-referrer",
}

export default function UnsubscribePage() {
  return (
    <main className="mx-auto flex min-h-svh max-w-xl flex-col items-start justify-center gap-5 px-5 py-12">
      <h1 className="font-display text-title leading-title tracking-headline">
        Testimonial requests
      </h1>
      <Unsubscribe />
    </main>
  )
}
