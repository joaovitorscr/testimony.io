"use client";

import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { useMutation } from "convex/react";
import { CheckIcon, ChevronsUpDown, Plus } from "lucide-react";
import { useState } from "react";

import { CreateProjectDialog } from "@/components/create-project-dialog";
import { useProject } from "@/components/project-context";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

function projectMonogram(name: string) {
  const first = name.trim().charAt(0);
  return first === "" ? "P" : first.toUpperCase();
}

export function ProjectSwitcher() {
  const { isMobile, state } = useSidebar();
  const { project: activeProject, projects } = useProject();
  const setActive = useMutation(api.projects.setActive);

  const [showNewProjectDialog, setShowNewProjectDialog] = useState(false);

  const handleSetActiveProject = async (projectId: Id<"projects">) => {
    if (projectId === activeProject._id) {
      return;
    }
    await setActive({ projectId });
  };

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <Tooltip>
            <TooltipTrigger asChild>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton
                  size="lg"
                  className="h-11 rounded-[var(--radius)] border border-sidebar-border bg-panel px-2 transition-[background-color,border-color] duration-150 ease-out group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:border-transparent group-data-[collapsible=icon]:bg-transparent group-data-[collapsible=icon]:p-0! hover:border-foreground/20 hover:bg-panel group-data-[collapsible=icon]:hover:bg-sidebar-accent data-[state=open]:border-foreground/25 data-[state=open]:bg-panel"
                >
                  <div className="flex size-7 shrink-0 items-center justify-center rounded-[3px] border border-sidebar-border bg-sidebar font-mono text-[11px] font-medium text-foreground">
                    {projectMonogram(activeProject.name)}
                  </div>
                  <div className="grid flex-1 text-left leading-tight group-data-[collapsible=icon]:hidden">
                    <span className="truncate text-[13px] font-medium text-foreground">
                      {activeProject.name}
                    </span>
                    <span className="flex items-center gap-1.5 truncate font-mono text-[11px] text-muted-foreground">
                      <span
                        aria-hidden="true"
                        className={
                          activeProject.isCollecting
                            ? "size-1.5 shrink-0 rounded-full bg-success"
                            : "size-1.5 shrink-0 rounded-full bg-muted-foreground/40"
                        }
                      />
                      <span className="truncate">{activeProject.slug}</span>
                    </span>
                  </div>
                  <ChevronsUpDown className="ml-auto size-3.5 shrink-0 text-muted-foreground group-data-[collapsible=icon]:hidden" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
            </TooltipTrigger>
            <TooltipContent side="right" align="center" hidden={state !== "collapsed" || isMobile}>
              {activeProject.name}
            </TooltipContent>
          </Tooltip>
          <DropdownMenuContent
            className="w-(--radix-dropdown-menu-trigger-width) min-w-60 overscroll-contain rounded-[var(--radius)] border-border bg-panel p-1"
            align="start"
            side={isMobile ? "bottom" : "right"}
            sideOffset={6}
          >
            <DropdownMenuLabel className="px-2 py-1.5 font-mono text-[10px] font-medium tracking-[0.12em] text-muted-foreground uppercase">
              Projects
            </DropdownMenuLabel>
            <DropdownMenuGroup>
              {projects.map((project) => {
                const isCurrent = project._id === activeProject._id;
                return (
                  <DropdownMenuItem
                    key={project._id}
                    onClick={() => {
                      void handleSetActiveProject(project._id);
                    }}
                    className="gap-2.5 rounded-[3px] px-2 py-1.5 text-[13px]"
                  >
                    <div className="flex size-6 shrink-0 items-center justify-center rounded-[3px] border border-border bg-card font-mono text-[10px] font-medium text-foreground">
                      {projectMonogram(project.name)}
                    </div>
                    <div className="min-w-0 flex-1 leading-tight">
                      <span className="block truncate font-medium text-foreground">
                        {project.name}
                      </span>
                      <span className="block truncate font-mono text-[11px] text-muted-foreground">
                        {project.slug}
                      </span>
                    </div>
                    {isCurrent && <CheckIcon className="ml-auto size-3.5 shrink-0 text-primary" />}
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem
                className="gap-2.5 rounded-[3px] px-2 py-1.5 text-[13px] text-muted-foreground"
                onClick={() => {
                  setShowNewProjectDialog(true);
                }}
              >
                <div className="flex size-6 shrink-0 items-center justify-center rounded-[3px] border border-dashed border-border bg-background">
                  <Plus className="size-3.5" />
                </div>
                <span>New project</span>
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
      {showNewProjectDialog && <CreateProjectDialog onOpenChange={setShowNewProjectDialog} />}
    </SidebarMenu>
  );
}
