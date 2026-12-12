"use client"

import { api } from "@convex/_generated/api"
import { useQuery } from "convex/react"
import {
  LayoutDashboardIcon,
  LayoutIcon,
  LinkIcon,
  MessageCircleIcon,
  SettingsIcon,
} from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useState } from "react"

import { useProject } from "@/components/project-context"
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { formatCappedCount } from "@/lib/format"

const groups = [
  {
    title: "Workspace",
    items: [
      { title: "Dashboard", url: "", icon: LayoutDashboardIcon },
      { title: "Testimonials", url: "/testimonials", icon: MessageCircleIcon },
      { title: "Collect", url: "/collect", icon: LinkIcon },
      { title: "Display", url: "/display", icon: LayoutIcon },
    ],
  },
  {
    title: "Project",
    items: [{ title: "Settings", url: "/settings", icon: SettingsIcon }],
  },
] as const

export function NavMain() {
  const pathname = usePathname()
  const { setOpenMobile, state, isMobile } = useSidebar()
  const [browsing, setBrowsing] = useState(false)
  const [prefetchHref, setPrefetchHref] = useState<string>()
  const { project, basePath } = useProject()
  const counts = useQuery(api.testimonials.counts, { projectId: project._id })
  const pending = counts?.pending ?? 0
  const pendingLabel =
    counts !== undefined && pending > 0
      ? formatCappedCount(pending, counts.cap)
      : null

  return groups.map((group) => (
    <SidebarGroup key={group.title}>
      <SidebarGroupLabel>{group.title}</SidebarGroupLabel>
      <SidebarMenu onPointerLeave={() => setBrowsing(false)}>
        {group.items.map((item) => {
          const href = `${basePath}${item.url}` as const
          const isActive = pathname === href
          const showPending =
            item.url === "/testimonials" && pendingLabel !== null
          const tooltip = showPending
            ? `${item.title} (${pendingLabel} pending)`
            : item.title

          return (
            <SidebarMenuItem key={item.title}>
              <Tooltip
                delayDuration={browsing ? 0 : 350}
                onOpenChange={(open) => {
                  if (open) setBrowsing(true)
                }}
              >
                <TooltipTrigger asChild>
                  <SidebarMenuButton isActive={isActive} asChild>
                    <Link
                      aria-label={tooltip}
                      href={href}
                      prefetch={!isActive && prefetchHref === href}
                      onMouseEnter={() => setPrefetchHref(href)}
                      onFocus={() => setPrefetchHref(href)}
                      onTouchStart={() => setPrefetchHref(href)}
                      onNavigate={() => setOpenMobile(false)}
                      aria-current={isActive ? "page" : undefined}
                    >
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className="absolute inset-y-1.5 left-0 w-0.5 rounded-full bg-primary group-data-[collapsible=icon]:inset-x-2 group-data-[collapsible=icon]:inset-y-auto group-data-[collapsible=icon]:bottom-0 group-data-[collapsible=icon]:h-0.5 group-data-[collapsible=icon]:w-auto"
                        />
                      )}
                      <item.icon strokeWidth={1.75} />
                      <span className="truncate group-data-[collapsible=icon]:hidden">
                        {item.title}
                      </span>
                      {showPending && (
                        <>
                          <span className="ml-auto rounded-sm bg-sidebar-accent px-1.5 py-0.5 font-mono text-2xs leading-none font-medium text-foreground tabular-nums group-data-[collapsible=icon]:hidden">
                            {pendingLabel}
                          </span>
                          <span
                            aria-hidden="true"
                            className="absolute top-1.5 right-1.5 hidden size-1.5 rounded-full bg-primary group-data-[collapsible=icon]:block"
                          />
                        </>
                      )}
                    </Link>
                  </SidebarMenuButton>
                </TooltipTrigger>
                <TooltipContent
                  side="right"
                  sideOffset={6}
                  hidden={state !== "collapsed" || isMobile}
                >
                  {tooltip}
                </TooltipContent>
              </Tooltip>
            </SidebarMenuItem>
          )
        })}
      </SidebarMenu>
    </SidebarGroup>
  ))
}
