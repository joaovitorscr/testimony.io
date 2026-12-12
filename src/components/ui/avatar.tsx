"use client"

import * as AvatarPrimitive from "@radix-ui/react-avatar"
import * as React from "react"

import { cn } from "@/lib/utils"

function Avatar({
  className,
  bordered = false,
  ...props
}: React.ComponentProps<typeof AvatarPrimitive.Root> & {
  bordered?: boolean
}) {
  return (
    <AvatarPrimitive.Root
      data-slot="avatar"
      className={cn(
        "relative flex size-8 shrink-0 overflow-hidden rounded-full",
        bordered && "border border-border",
        className
      )}
      {...props}
    />
  )
}

function AvatarImage({
  className,
  ...props
}: React.ComponentProps<typeof AvatarPrimitive.Image>) {
  return (
    <AvatarPrimitive.Image
      data-slot="avatar-image"
      className={cn("aspect-square size-full object-cover", className)}
      {...props}
    />
  )
}

function AvatarFallback({
  className,
  variant = "default",
  ...props
}: React.ComponentProps<typeof AvatarPrimitive.Fallback> & {
  variant?: "default" | "muted" | "panel" | "sidebar" | "large"
}) {
  return (
    <AvatarPrimitive.Fallback
      data-slot="avatar-fallback"
      className={cn(
        "flex size-full items-center justify-center rounded-full font-mono text-label font-medium text-foreground",
        variant === "default" && "bg-secondary",
        variant === "muted" && "bg-muted",
        variant === "panel" && "bg-card",
        variant === "sidebar" && "bg-sidebar-accent",
        variant === "large" && "bg-muted font-sans text-base",
        className
      )}
      {...props}
    />
  )
}

export { Avatar, AvatarImage, AvatarFallback }
