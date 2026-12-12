import { cookies } from "next/headers"

import { PageHeader } from "@/components/page-header"
import { ProjectProvider } from "@/components/project-provider"
import { AppSidebar } from "@/components/sidebar/app-sidebar"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"

type Props = LayoutProps<"/projects/[slug]">

export async function generateMetadata({ params }: Props) {
  const { slug } = await params
  return { title: slug, robots: { index: false, follow: false } }
}

export default async function ProjectLayout({ children, params }: Props) {
  const { slug } = await params
  const sidebarOpen = (await cookies()).get("sidebar_state")?.value !== "false"
  return (
    <ProjectProvider slug={slug}>
      <SidebarProvider defaultOpen={sidebarOpen} className="h-dvh min-h-0">
        <AppSidebar />
        <SidebarInset className="min-h-0 min-w-0">
          <PageHeader />
          {children}
        </SidebarInset>
      </SidebarProvider>
    </ProjectProvider>
  )
}
