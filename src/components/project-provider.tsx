"use client";

import { api } from "@convex/_generated/api";
import { useConvexAuth, useQuery } from "convex/react";
import { Loader2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect } from "react";

import { ProjectContext } from "@/components/project-context";

function FullPageSpinner() {
  return (
    <main className="flex min-h-svh flex-1 items-center justify-center bg-background">
      <Loader2Icon className="size-8 animate-spin text-muted-foreground" />
    </main>
  );
}

/**
 * Resolves the project the dashboard works on. Users without a project are
 * redirected to the dedicated onboarding screen instead of the dashboard.
 */
export function ProjectProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { isAuthenticated } = useConvexAuth();
  const project = useQuery(api.projects.current);
  const projects = useQuery(api.projects.list);

  useEffect(() => {
    if (isAuthenticated && project === null) {
      router.replace("/onboarding");
    }
  }, [isAuthenticated, project, router]);

  if (project === undefined || projects === undefined || project === null) {
    return <FullPageSpinner />;
  }

  return (
    <ProjectContext.Provider value={{ project, projects }}>{children}</ProjectContext.Provider>
  );
}
