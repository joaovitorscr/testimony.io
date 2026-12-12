"use client"

import { ConvexProvider, ConvexReactClient } from "convex/react"
import { ThemeProvider } from "next-themes"
import type { ReactNode } from "react"

import { Toaster } from "@/components/ui/sonner"
import { env } from "@/env"

const client = new ConvexReactClient(env.NEXT_PUBLIC_CONVEX_URL)

export function AnonymousForm({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system">
      <ConvexProvider client={client}>{children}</ConvexProvider>
      <Toaster />
    </ThemeProvider>
  )
}
