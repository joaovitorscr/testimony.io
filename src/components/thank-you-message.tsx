import type { Doc } from "@convex/_generated/dataModel"
import { ArrowUpRightIcon } from "lucide-react"

import { Button } from "@/components/ui/button"

export function ThankYouMessage({
  settings,
  projectName,
  firstName,
}: {
  settings: Doc<"projects">["thankYou"] | null
  projectName: string
  firstName: string
}) {
  const link = settings?.link

  return (
    <div className="flex min-w-0 flex-col gap-1.5 [overflow-wrap:anywhere]">
      <h2
        dir="auto"
        className="font-display text-title leading-title font-normal tracking-headline"
      >
        {settings?.heading ?? `Thank you, ${firstName}.`}
      </h2>
      {settings?.message && (
        <p dir="auto" className="text-sm/relaxed whitespace-pre-line">
          {settings.message}
        </p>
      )}
      <p className="text-sm/relaxed text-muted-foreground">
        {projectName} will read it before it appears anywhere.
        {!link && " You can close this page."}
      </p>
      {link && (
        <Button
          asChild
          className="mt-2 h-auto min-h-9 max-w-full self-start whitespace-normal"
        >
          <a href={link.url} target="_blank" rel="noopener noreferrer">
            <span dir="auto" className="min-w-0">
              {link.label}
            </span>
            <ArrowUpRightIcon data-icon="inline-end" aria-hidden="true" />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        </Button>
      )}
    </div>
  )
}
