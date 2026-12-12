"use client"

import { DashboardOverview } from "@/app/(main)/(private)/_components/dashboard-overview"
import { PageHeading } from "@/components/page-heading"
import { useProject } from "@/components/project-context"

export default function ProjectPage() {
  const { project } = useProject()
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-6 py-8 lg:px-10">
        <PageHeading
          title={project.name}
          description="See what needs review, share your collection link, and check what's live on your site."
        />
        <DashboardOverview />
      </div>
    </div>
  )
}
