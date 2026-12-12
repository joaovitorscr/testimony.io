import { api } from "@convex/_generated/api"
import { DEFAULT_PROMPT } from "@convex/lib/collect"
import { fetchQuery } from "convex/nextjs"
import type { Metadata } from "next"
import { cache } from "react"

import { CollectionSurface } from "@/components/collection-brand"

import { CollectStatus } from "./_components/collect-status"
import { TestimonialForm } from "./_components/testimonial-form"

type Props = { params: Promise<{ slug: string }> }

const getForm = cache(async (slug: string) =>
  fetchQuery(api.collect.getForm, { slug })
)

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const form = await getForm(slug)
  return form.status === "not-found"
    ? { title: "Page not found" }
    : { title: `Share your experience with ${form.project.name}` }
}

export default async function CollectionPage({ params }: Props) {
  const { slug } = await params
  const form = await getForm(slug)

  if (form.status !== "ok") {
    return (
      <CollectStatus
        status={form.status}
        projectName={form.status === "paused" ? form.project.name : undefined}
      />
    )
  }

  const { name, prompt } = form.project
  return (
    <main className="flex min-h-svh w-full justify-center bg-background px-4 py-10 md:py-20">
      <CollectionSurface accentColor={form.branding?.accentColor}>
        <TestimonialForm
          slug={slug}
          projectName={name}
          logoUrl={form.branding?.logoUrl}
          prompt={prompt ?? DEFAULT_PROMPT}
          guidedQuestions={form.project.guidedQuestions}
        />
      </CollectionSurface>
    </main>
  )
}
