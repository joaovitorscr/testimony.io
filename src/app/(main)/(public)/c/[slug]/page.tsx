import { api } from "@convex/_generated/api"
import { fetchQuery } from "convex/nextjs"
import type { Metadata } from "next"
import { cache } from "react"

import { Collection } from "./_components/collection"

type Props = {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ embed?: string | string[] }>
}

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

export default async function CollectionPage({ params, searchParams }: Props) {
  const { slug } = await params
  const form = await getForm(slug)
  const embedded = (await searchParams).embed === "1"

  return <Collection slug={slug} form={form} embedded={embedded} />
}
