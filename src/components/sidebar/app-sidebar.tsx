"use client"

import Image from "next/image"
import Link from "next/link"
import type { ComponentProps } from "react"

import { useProject } from "@/components/project-context"
import { NavUser } from "@/components/sidebar/nav-user"
import { ProjectSwitcher } from "@/components/sidebar/project-switcher"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar"

import { NavMain } from "./nav-main"

export function AppSidebar(props: ComponentProps<typeof Sidebar>) {
  const { basePath } = useProject()
  const { setOpenMobile } = useSidebar()

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-sidebar-border px-3 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
          <Link
            href={basePath}
            onNavigate={() => setOpenMobile(false)}
            aria-label="Project dashboard"
            className="flex items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
          >
            <Image
              className="h-4.5 w-auto group-data-[collapsible=icon]:hidden dark:hidden"
              src="/branding_black.svg"
              alt="Testimony.io"
              width={118}
              height={20}
              priority
            />
            <Image
              className="hidden h-4.5 w-auto dark:block dark:group-data-[collapsible=icon]:hidden"
              src="/branding_white.svg"
              alt="Testimony.io"
              width={118}
              height={20}
              priority
            />
            <Image
              className="hidden size-5 group-data-[collapsible=icon]:block dark:group-data-[collapsible=icon]:hidden"
              src="/logo_black.svg"
              alt="Testimony.io"
              width={20}
              height={20}
              priority
            />
            <Image
              className="hidden size-5 dark:group-data-[collapsible=icon]:block"
              src="/logo_white.svg"
              alt="Testimony.io"
              width={20}
              height={20}
              priority
            />
          </Link>
          <SidebarTrigger
            className="group-data-[collapsible=icon]:hidden"
            aria-label="Collapse sidebar"
          />
        </div>

        <div className="px-2 pt-2.5 pb-1.5">
          <ProjectSwitcher />
        </div>
      </SidebarHeader>

      <SidebarContent>
        <NavMain />
      </SidebarContent>

      <SidebarFooter>
        <NavUser />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
