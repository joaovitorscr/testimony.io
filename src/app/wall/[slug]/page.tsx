import { api } from "@convex/_generated/api"
import { notFound } from "next/navigation"
import { cache } from "react"

import { TestimonialWidget } from "@/components/widgets/testimonial-widget"
import { publicWidgetClient } from "@/lib/public-widget"
import { cn } from "@/lib/utils"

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
  const { projectName, settings, testimonials } = await getWall(slug)
  const layout =
    settings.layout === "list" || settings.layout === "masonry"
      ? settings.layout
      : "grid"
  return (
    <main
      data-wall-theme={settings.theme}
      className="min-h-svh px-4 py-12 sm:px-8 sm:py-20"
    >
      <div
        className={cn(
          "mx-auto flex flex-col gap-8 [--tm-font:var(--font-geist)]",
          layout === "list" ? "max-w-2xl" : "max-w-6xl"
        )}
      >
        <header className="flex flex-col gap-2 text-center">
          <p className="font-mono text-label font-medium tracking-label uppercase opacity-70">
            Wall of Love
          </p>
          <h1
            dir="auto"
            className="font-display text-title leading-headline tracking-headline wrap-anywhere sm:text-headline-lg"
          >
            {projectName}
          </h1>
        </header>
        {testimonials.length === 0 ? (
          <p className="text-center text-sm opacity-70">No testimonials yet.</p>
        ) : (
          <TestimonialWidget
            testimonials={testimonials}
            settings={{ ...settings, layout }}
          />
        )}
      </div>
    </main>
  )
}
