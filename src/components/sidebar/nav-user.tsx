"use client"

import { useAuthActions } from "@convex-dev/auth/react"
import { api } from "@convex/_generated/api"
import { useQuery } from "convex/react"
import { BadgeCheck, ChevronsUpDown, LogOut } from "lucide-react"
import { usePathname, useRouter } from "next/navigation"
import { toast } from "sonner"

import { useProject } from "@/components/project-context"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { getInitials } from "@/lib/format"

export function NavUser() {
  const { isMobile, state, setOpenMobile } = useSidebar()
  const { basePath } = useProject()
  const pathname = usePathname()
  const router = useRouter()
  const { signOut } = useAuthActions()
  const user = useQuery(api.users.me)

  if (user === undefined) {
    return <Skeleton className="h-11 w-full" />
  }

  if (user === null) {
    return null
  }

  const initial = getInitials(user.name ?? user.email ?? "U", 1)
  const displayName = user.name ?? user.email ?? "Account"
  const isAccountPage = pathname === `${basePath}/account`

  const handleSignOut = async () => {
    try {
      await signOut()
      router.push("/sign-in")
    } catch {
      toast.error("Couldn't log out. Try again.")
    }
  }

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <Tooltip delayDuration={350}>
            <TooltipTrigger asChild>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton
                  aria-label={`Account menu, ${displayName}`}
                  variant="user"
                  size="lg"
                  isActive={isAccountPage}
                >
                  <Avatar bordered className="size-7">
                    <AvatarImage
                      src={user.image ?? undefined}
                      alt={displayName}
                    />
                    <AvatarFallback variant="sidebar">{initial}</AvatarFallback>
                  </Avatar>
                  <div className="grid min-w-0 flex-1 text-left leading-tight group-data-[collapsible=icon]:hidden">
                    <span className="truncate text-compact font-medium text-foreground">
                      {displayName}
                    </span>
                    {user.email !== null && (
                      <span className="truncate text-label text-muted-foreground">
                        {user.email}
                      </span>
                    )}
                  </div>
                  <ChevronsUpDown className="ml-auto size-3.5 shrink-0 text-muted-foreground group-data-[collapsible=icon]:hidden" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
            </TooltipTrigger>
            <TooltipContent
              side="right"
              sideOffset={6}
              align="center"
              hidden={state !== "collapsed" || isMobile}
            >
              {displayName}
            </TooltipContent>
          </Tooltip>
          <DropdownMenuContent
            className="w-(--radix-dropdown-menu-trigger-width) min-w-56"
            side={isMobile ? "bottom" : "right"}
            align="end"
            sideOffset={6}
          >
            <DropdownMenuLabel variant="flush">
              <div className="flex items-center gap-2.5 px-2 py-1.5 text-left">
                <Avatar bordered className="size-7">
                  <AvatarImage
                    src={user.image ?? undefined}
                    alt={displayName}
                  />
                  <AvatarFallback variant="panel">{initial}</AvatarFallback>
                </Avatar>
                <div className="grid min-w-0 flex-1 text-left leading-tight">
                  <span className="truncate text-compact font-medium text-foreground">
                    {displayName}
                  </span>
                  {user.email !== null && (
                    <span className="truncate text-label text-muted-foreground">
                      {user.email}
                    </span>
                  )}
                </div>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem
                onClick={() => {
                  setOpenMobile(false)
                  router.push(`${basePath}/account`)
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
                onClick={() => {
                  void handleSignOut()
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
  )
}
