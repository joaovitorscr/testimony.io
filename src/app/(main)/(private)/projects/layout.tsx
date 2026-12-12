import { api } from "@convex/_generated/api"
import { fetchQuery } from "convex/nextjs"

import { ProjectProvider } from "@/components/project-provider"
import { convexAuthNextjsAccessToken } from "@/lib/convex-auth"

export default async function ProjectsLayout({
  children,
}: LayoutProps<"/projects">) {
  const token = await convexAuthNextjsAccessToken()
  const projects = token
    ? await fetchQuery(api.projects.list, {}, { token })
    : undefined

  return (
    <ProjectProvider initialProjects={projects}>{children}</ProjectProvider>
  )
}
