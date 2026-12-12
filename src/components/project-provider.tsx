"use client"

import { api } from "@convex/_generated/api"
import { useQuery } from "convex/react"
import Link from "next/link"
import { useParams } from "next/navigation"
import type { ReactNode } from "react"

import {
  ProjectContext,
  type ProjectSummary,
} from "@/components/project-context"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"

/** Resolve only the requested workspace from the signed-in user's memberships. */
export function ProjectProvider({
  initialProjects,
  children,
}: {
  initialProjects: ProjectSummary[] | undefined
  children: ReactNode
}) {
  const { slug } = useParams<{ slug: string }>()
  const projects = useQuery(api.projects.list) ?? initialProjects
  if (projects === undefined) {
    return (
      <main className="flex min-h-svh items-center justify-center">
        <Spinner className="size-8" />
      </main>
    )
  }

  const project = projects.find((item) => item.slug === slug)
  if (!project) {
    return (
      <main className="flex min-h-svh flex-col items-center justify-center gap-4 px-6 text-center">
        <h1 className="font-display text-title tracking-headline">
          Project unavailable
        </h1>
        <p className="text-sm text-muted-foreground">
          This project doesn’t exist or you don’t have access to it.
        </p>
        <Button asChild>
          <Link href="/">Back to dashboard</Link>
        </Button>
      </main>
    )
  }

  return (
    <ProjectContext.Provider
      value={{ project, projects, basePath: `/projects/${project.slug}` }}
    >
      {children}
    </ProjectContext.Provider>
  )
}
