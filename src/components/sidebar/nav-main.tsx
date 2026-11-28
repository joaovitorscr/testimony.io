"use client";

import { api } from "@convex/_generated/api";
import { useQuery } from "convex/react";
import { type LucideIcon, SettingsIcon } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { useProject } from "@/components/project-context";
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";

/** 10px monospace tracked eyebrow for a sidebar section. */
const GROUP_LABEL =
  "h-7 px-2 font-mono text-[10px] font-medium tracking-[0.12em] text-muted-foreground/85 uppercase";

/** Crisp paper-tab nav row with a single Cursory Orange rule on the active item. */
const NAV_ITEM =
  "relative h-8.5 rounded-[var(--radius)] border border-transparent px-2.5 text-[13.5px] font-normal text-muted-foreground transition-[width,height,padding,color,background-color,border-color] duration-150 ease-out hover:bg-sidebar-accent/70 hover:text-foreground data-[active=true]:border-sidebar-border data-[active=true]:bg-panel data-[active=true]:font-medium data-[active=true]:text-foreground group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0! [&>svg]:size-4 [&>svg]:shrink-0 [&>svg]:text-muted-foreground/85 hover:[&>svg]:text-foreground data-[active=true]:[&>svg]:text-foreground";

function formatPendingCount(pending: number, cap: number) {
  return pending >= cap ? `${cap}+` : String(pending);
}

/** Primary workspace routes, with live pending count on Testimonials. */
export function NavMain({
  items,
}: {
  items: {
    title: string;
    url: Route;
    icon: LucideIcon;
  }[];
}) {
  const pathname = usePathname();
  const { project } = useProject();
  const counts = useQuery(api.testimonials.counts, { projectId: project._id });
  const pending = counts?.pending ?? 0;
  const pendingLabel =
    counts !== undefined && pending > 0 ? formatPendingCount(pending, counts.cap) : null;

  return (
    <SidebarGroup className="py-1.5">
      <SidebarGroupLabel className={GROUP_LABEL}>Workspace</SidebarGroupLabel>
      <SidebarMenu className="gap-0.5">
        {items.map((item) => {
          const isActive = pathname.startsWith(item.url);
          const showPending = item.url === "/testimonials" && pendingLabel !== null;
          const tooltip = showPending ? `${item.title} (${pendingLabel} pending)` : item.title;

          return (
            <SidebarMenuItem key={item.title}>
              <SidebarMenuButton tooltip={tooltip} isActive={isActive} className={NAV_ITEM} asChild>
                <Link href={item.url} aria-current={isActive ? "page" : undefined}>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-y-1.5 left-0 w-[2px] rounded-full bg-primary group-data-[collapsible=icon]:inset-x-2 group-data-[collapsible=icon]:inset-y-auto group-data-[collapsible=icon]:bottom-0 group-data-[collapsible=icon]:h-[2px] group-data-[collapsible=icon]:w-auto"
                    />
                  )}
                  <item.icon strokeWidth={1.75} />
                  <span className="truncate group-data-[collapsible=icon]:hidden">
                    {item.title}
                  </span>
                  {showPending && (
                    <>
                      <span className="ml-auto rounded-[2px] bg-sidebar-accent px-1.5 py-0.5 font-mono text-[10px] leading-none font-medium text-foreground tabular-nums group-data-[collapsible=icon]:hidden">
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
            </SidebarMenuItem>
          );
        })}
      </SidebarMenu>
    </SidebarGroup>
  );
}

/** The project group: opens the project settings dialog. */
export function NavProject({ onOpenSettings }: { onOpenSettings: () => void }) {
  return (
    <SidebarGroup className="py-1.5">
      <SidebarGroupLabel className={GROUP_LABEL}>Project</SidebarGroupLabel>
      <SidebarMenu className="gap-0.5">
        <SidebarMenuItem>
          <SidebarMenuButton tooltip="Settings" className={NAV_ITEM} onClick={onOpenSettings}>
            <SettingsIcon strokeWidth={1.75} />
            <span className="group-data-[collapsible=icon]:hidden">Settings</span>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    </SidebarGroup>
  );
}
