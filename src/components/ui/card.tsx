import * as React from "react"

import { cn } from "@/lib/utils"

function Card({
  className,
  variant = "default",
  ...props
}: React.ComponentProps<"div"> & { variant?: "default" | "flush" }) {
  return (
    <div
      data-slot="card"
      data-variant={variant}
      className={cn(
        "flex flex-col rounded-md border border-border/80 bg-card text-card-foreground",
        variant === "flush" ? "gap-0 overflow-hidden pt-5 pb-0" : "gap-5 py-5",
        className
      )}
      {...props}
    />
  )
}

function CardHeader({
  className,
  variant = "default",
  ...props
}: React.ComponentProps<"div"> & {
  variant?: "default" | "bordered" | "compact"
}) {
  return (
    <div
      data-slot="card-header"
      className={cn(
        "@container/card-header grid auto-rows-min grid-rows-[auto_auto] items-start gap-2 px-6 has-data-[slot=card-action]:grid-cols-[minmax(0,1fr)_auto]",
        variant === "bordered" && "border-b border-border pb-5",
        variant === "compact" && "pb-4",
        variant === "default" && "[.border-b]:pb-6",
        className
      )}
      {...props}
    />
  )
}

function CardTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-title"
      className={cn(
        "font-display leading-none font-normal tracking-snug text-card",
        className
      )}
      {...props}
    />
  )
}

function CardDescription({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-description"
      className={cn("text-compact text-muted-foreground", className)}
      {...props}
    />
  )
}

function CardAction({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-action"
      className={cn(
        "col-start-2 row-span-2 row-start-1 self-start justify-self-end",
        className
      )}
      {...props}
    />
  )
}

function CardContent({
  className,
  variant = "default",
  ...props
}: React.ComponentProps<"div"> & {
  variant?: "default" | "padded" | "compact"
}) {
  return (
    <div
      data-slot="card-content"
      className={cn(
        "px-6",
        variant === "padded" && "py-6",
        variant === "compact" && "pb-5",
        className
      )}
      {...props}
    />
  )
}

function CardFooter({
  className,
  variant = "default",
  ...props
}: React.ComponentProps<"div"> & { variant?: "default" | "muted" }) {
  return (
    <div
      data-slot="card-footer"
      className={cn(
        "flex items-center px-6",
        variant === "muted"
          ? "border-t border-border bg-muted/30 py-3 text-compact text-muted-foreground"
          : "[.border-t]:pt-6",
        className
      )}
      {...props}
    />
  )
}

export {
  Card,
  CardHeader,
  CardFooter,
  CardTitle,
  CardAction,
  CardDescription,
  CardContent,
}
