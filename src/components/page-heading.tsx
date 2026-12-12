import type { ReactNode } from "react"

/**
 * Title block at the top of every dashboard page; `actions` sit on the right.
 * Place it inside the page container, which sets the width and side padding.
 */
export function PageHeading({
  title,
  description,
  actions,
}: {
  title: string
  description?: ReactNode
  actions?: ReactNode
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
      <div className="flex max-w-2xl min-w-0 flex-col gap-1.5">
        <h1
          dir="auto"
          className="font-display text-title leading-title font-normal tracking-headline [overflow-wrap:anywhere] text-foreground sm:text-headline-lg"
        >
          {title}
        </h1>
        {description !== undefined && (
          <p className="text-sm leading-relaxed text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      {actions !== undefined && (
        <div className="flex items-center gap-2.5">{actions}</div>
      )}
    </header>
  )
}
