"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import { api } from "@convex/_generated/api";
import { useQuery } from "convex/react";
import { BadgeCheck, ChevronsUpDown, LogOut } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

function userInitial(name: string | null, email: string | null) {
  const trimmedName = name?.trim() ?? "";
  if (trimmedName.length > 0) {
    return trimmedName.charAt(0).toUpperCase();
  }
  const trimmedEmail = email?.trim() ?? "";
  if (trimmedEmail.length > 0) {
    return trimmedEmail.charAt(0).toUpperCase();
  }
  return "U";
}

export function NavUser() {
  const { isMobile, state } = useSidebar();
  const pathname = usePathname();
  const router = useRouter();
  const { signOut } = useAuthActions();
  const user = useQuery(api.users.me);

  if (user === undefined) {
    return <Skeleton className="h-11 w-full rounded-[var(--radius)]" />;
  }

  if (user === null) {
    return null;
  }

  const initial = userInitial(user.name, user.email);
  const displayName = user.name ?? user.email ?? "Account";
  const isAccountPage = pathname.startsWith("/account");

  const handleSignOut = async () => {
    await signOut();
    router.push("/sign-in");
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
                  isActive={isAccountPage}
                  className="h-11 rounded-[var(--radius)] border border-transparent px-2 transition-[background-color,border-color] duration-150 ease-out group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0! hover:bg-sidebar-accent/70 data-[active=true]:border-sidebar-border data-[active=true]:bg-panel data-[state=open]:bg-sidebar-accent"
                >
                  <Avatar className="size-7 rounded-full border border-sidebar-border">
                    <AvatarImage src={user.image ?? undefined} alt={displayName} />
                    <AvatarFallback className="rounded-full bg-sidebar-accent font-mono text-[11px] font-medium text-foreground">
                      {initial}
                    </AvatarFallback>
                  </Avatar>
                  <div className="grid flex-1 text-left leading-tight group-data-[collapsible=icon]:hidden">
                    <span className="truncate text-[13px] font-medium text-foreground">
                      {displayName}
                    </span>
                    {user.email !== null && (
                      <span className="truncate text-[11px] text-muted-foreground">
                        {user.email}
                      </span>
                    )}
                  </div>
                  <ChevronsUpDown className="ml-auto size-3.5 shrink-0 text-muted-foreground group-data-[collapsible=icon]:hidden" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
            </TooltipTrigger>
            <TooltipContent side="right" align="center" hidden={state !== "collapsed" || isMobile}>
              {displayName}
            </TooltipContent>
          </Tooltip>
          <DropdownMenuContent
            className="w-(--radix-dropdown-menu-trigger-width) min-w-56 overscroll-contain rounded-[var(--radius)] border-border bg-panel p-1"
            side={isMobile ? "bottom" : "right"}
            align="end"
            sideOffset={6}
          >
            <DropdownMenuLabel className="p-0 font-normal">
              <div className="flex items-center gap-2.5 px-2 py-1.5 text-left">
                <Avatar className="size-7 rounded-full border border-border">
                  <AvatarImage src={user.image ?? undefined} alt={displayName} />
                  <AvatarFallback className="rounded-full bg-card font-mono text-[11px] font-medium text-foreground">
                    {initial}
                  </AvatarFallback>
                </Avatar>
                <div className="grid flex-1 text-left leading-tight">
                  <span className="truncate text-[13px] font-medium text-foreground">
                    {displayName}
                  </span>
                  {user.email !== null && (
                    <span className="truncate text-[11px] text-muted-foreground">{user.email}</span>
                  )}
                </div>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem
                className="rounded-[3px]"
                onClick={() => {
                  router.push("/account");
                }}
              >
                <BadgeCheck />
                Account
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem
                variant="destructive"
                className="rounded-[3px]"
                onClick={() => {
                  void handleSignOut();
                }}
              >
                <LogOut />
                Log out
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
