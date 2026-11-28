import * as React from "react"

import { cn } from "@/lib/utils"

function Input({
  className,
  type,
  tone = "default",
  mono = false,
  ...props
}: React.ComponentProps<"input"> & {
  tone?: "default" | "muted"
  mono?: boolean
}) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-9 w-full min-w-0 rounded-md border border-input bg-panel px-3 py-1 text-sm transition-[color,border-color] outline-none selection:bg-primary selection:text-primary-foreground file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground/75 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
        "focus-visible:border-primary focus-visible:ring-[2px] focus-visible:ring-ring/20",
        "aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40",
        tone === "muted" && "bg-muted/40 text-muted-foreground",
        mono && "font-mono text-compact",
        className
      )}
      {...props}
    />
  )
}

export { Input }
