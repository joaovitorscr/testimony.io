import { api } from "@convex/_generated/api"
import { fetchQuery } from "convex/nextjs"
import { headers } from "next/headers"
import { notFound } from "next/navigation"

import { Collection } from "../(main)/(public)/c/[slug]/_components/collection"
import { Wall } from "../wall/[slug]/wall"
import { AnonymousForm } from "./anonymous-form"

export const dynamic = "force-dynamic"

export default async function HostedPage() {
  const request = await headers()
  const slug = request.get("x-project-slug")
  if (!slug) notFound()
  if (request.get("x-public-page") === "/wall") {
    const wall = await fetchQuery(api.widgets.getWall, { slug })
    if (wall.status === "not-found") notFound()
    return (
      <>
        <title>{`${wall.projectName} · Wall of Love`}</title>
        <Wall {...wall} directAvatars />
      </>
    )
  }
  const form = await fetchQuery(api.collect.getForm, { slug })
  if (form.status === "not-found") notFound()
  return (
    <AnonymousForm>
      <title>{`Share your experience with ${form.project.name}`}</title>
      <Collection slug={slug} form={form} />
    </AnonymousForm>
  )
}
