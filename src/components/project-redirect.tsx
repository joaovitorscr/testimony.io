"use client"

import { api } from "@convex/_generated/api"
import { useConvexAuth, useQuery } from "convex/react"
import type { Route } from "next"
import { useRouter } from "next/navigation"
import { useEffect } from "react"

import { Spinner } from "@/components/ui/spinner"

/** Resolve bookmarks from before project URLs, including the selected review tab. */
export function ProjectRedirect() {
  const router = useRouter()
  const { isAuthenticated } = useConvexAuth()
  const project = useQuery(api.projects.current)

  useEffect(() => {
    if (project === undefined) return
    if (project === null) {
      if (isAuthenticated) router.replace("/onboarding")
      return
    }
    const { pathname, search, hash } = window.location
    const section = pathname === "/" ? "" : pathname
    router.replace(
      `/projects/${project.slug}${section}${search}${hash}` as Route
    )
  }, [isAuthenticated, project, router])

  return (
    <main className="flex min-h-svh items-center justify-center">
      <Spinner className="size-8" />
    </main>
  )
}
