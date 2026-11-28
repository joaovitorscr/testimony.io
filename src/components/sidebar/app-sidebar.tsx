"use client";

import { LayoutIcon, LinkIcon, type LucideIcon, MessageCircleIcon } from "lucide-react";
import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";
import { type ComponentProps, useState } from "react";

import { ProjectSettings } from "@/components/project-settings";
import { NavUser } from "@/components/sidebar/nav-user";
import { ProjectSwitcher } from "@/components/sidebar/project-switcher";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
  SidebarTrigger,
} from "@/components/ui/sidebar";

import { NavMain, NavProject } from "./nav-main";

const navMainItems: {
  title: string;
  url: Route;
  icon: LucideIcon;
}[] = [
  { title: "Testimonials", url: "/testimonials", icon: MessageCircleIcon },
  { title: "Collect", url: "/collect", icon: LinkIcon },
  { title: "Display", url: "/display", icon: LayoutIcon },
];

export function AppSidebar(props: ComponentProps<typeof Sidebar>) {
  const [projectSettingsOpen, setProjectSettingsOpen] = useState(false);

  return (
    <>
      <Sidebar collapsible="icon" className="border-r border-sidebar-border" {...props}>
        <SidebarHeader className="gap-0 p-0">
          <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-sidebar-border px-3 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
            <Link
              href="/testimonials"
              aria-label="Testimony.io home"
              className="flex items-center rounded-[var(--radius)] outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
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
              className="rounded-[var(--radius)] text-muted-foreground group-data-[collapsible=icon]:hidden hover:bg-sidebar-accent hover:text-foreground"
              aria-label="Collapse sidebar"
            />
          </div>

          <div className="px-2 pt-2.5 pb-1.5">
            <ProjectSwitcher />
          </div>
        </SidebarHeader>

        <SidebarContent className="gap-1 py-1">
          <NavMain items={navMainItems} />
          <NavProject
            onOpenSettings={() => {
              setProjectSettingsOpen(true);
            }}
          />
        </SidebarContent>

        <SidebarFooter className="border-t border-sidebar-border p-2">
          <NavUser />
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>
      {projectSettingsOpen && <ProjectSettings onOpenChange={setProjectSettingsOpen} />}
    </>
  );
}
