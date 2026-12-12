import type { api } from "@convex/_generated/api"
import { DEFAULT_PROMPT } from "@convex/lib/collect"
import type { FunctionReturnType } from "convex/server"

import { CollectionSurface } from "@/components/collection-brand"
import { EmbedResize } from "@/components/embed-resize"
import { cn } from "@/lib/utils"

import { CollectStatus } from "./collect-status"
import { TestimonialForm } from "./testimonial-form"

export function Collection({
  slug,
  form,
  embedded = false,
}: {
  slug: string
  form: FunctionReturnType<typeof api.collect.getForm>
  embedded?: boolean
}) {
  if (form.status !== "ok") {
    return (
      <CollectStatus
        embedded={embedded}
        status={form.status}
        projectName={form.status === "paused" ? form.project.name : undefined}
      />
    )
  }

  const { name, prompt } = form.project
  return (
    <main
      className={cn(
        "flex w-full justify-center bg-background",
        !embedded && "min-h-svh px-4 py-10 md:py-20"
      )}
    >
      <CollectionSurface accentColor={form.branding?.accentColor}>
        <TestimonialForm
          slug={slug}
          projectName={name}
          logoUrl={form.branding?.logoUrl}
          prompt={prompt ?? DEFAULT_PROMPT}
          allowVideo={form.project.allowVideo}
          guidedQuestions={form.project.guidedQuestions}
        />
      </CollectionSurface>
      {embedded && <EmbedResize />}
    </main>
  )
}
