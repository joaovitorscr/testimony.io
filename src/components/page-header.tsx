"use client"

import Link from "next/link"
import { useSelectedLayoutSegment } from "next/navigation"

import { useProject } from "@/components/project-context"
import { ThemeMenu } from "@/components/theme"
import { SidebarTrigger, useSidebar } from "@/components/ui/sidebar"

const SECTIONS: Partial<Record<string, string>> = {
  "": "Dashboard",
  testimonials: "Testimonials",
  collect: "Collect",
  display: "Display",
  settings: "Settings",
  account: "Account",
}

/** Top context bar: the current section on the left, the active project on the right. */
export function PageHeader() {
  const segment = useSelectedLayoutSegment()
  const { project, basePath } = useProject()
  const { state } = useSidebar()
  const section = SECTIONS[segment ?? ""]

  return (
    <header className="flex h-12 w-full shrink-0 items-center justify-between gap-3 border-b border-border bg-background px-3 lg:px-4">
      <div className="flex min-w-0 items-center gap-2 text-compact">
        <SidebarTrigger
          aria-label="Expand sidebar"
          className={state === "expanded" ? "md:hidden" : undefined}
        />
        <Link
          href={basePath}
          title={project.name}
          className="truncate text-muted-foreground hover:text-foreground focus-visible:outline-ring"
        >
          {project.name}
        </Link>
        {section !== undefined && (
          <>
            <span aria-hidden="true" className="text-muted-foreground/60">
              /
            </span>
            <span className="shrink-0 font-medium text-foreground">
              {section}
            </span>
          </>
        )}
      </div>
      <div className="ml-auto hidden max-w-[45%] min-w-0 items-center gap-2 rounded-sm border border-border bg-card px-2 py-1 font-mono text-label tracking-wider text-muted-foreground lg:flex">
        <span
          aria-hidden="true"
          className={
            project.isCollecting
              ? "size-1.5 shrink-0 rounded-full bg-success"
              : "size-1.5 shrink-0 rounded-full bg-muted-foreground/40"
          }
        />
        <span className="uppercase">Project</span>
        <span aria-hidden="true" className="opacity-40">
          /
        </span>
        <span title={project.slug} className="truncate text-foreground">
          {project.slug}
        </span>
      </div>
      <ThemeMenu />
    </header>
  )
}
