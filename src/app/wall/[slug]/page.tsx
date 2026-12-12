import { api } from "@convex/_generated/api"
import { notFound } from "next/navigation"
import { cache } from "react"

import { publicWidgetClient } from "@/lib/public-widget"

import { Wall } from "./wall"

export const revalidate = 60

export function generateStaticParams() {
  return []
}

const convex = publicWidgetClient(revalidate)
const getWall = cache(async (slug: string) => {
  const wall = await convex.query(api.widgets.getWall, { slug })
  if (wall.status === "not-found") {
    notFound()
  }
  return wall
})

export async function generateMetadata({ params }: PageProps<"/wall/[slug]">) {
  const { slug } = await params
  const { projectName } = await getWall(slug)
  return { title: `${projectName} · Wall of Love` }
}

export default async function WallPage({ params }: PageProps<"/wall/[slug]">) {
  const { slug } = await params
  return <Wall {...await getWall(slug)} />
}
