import { api } from "@convex/_generated/api"
import { fetchQuery } from "convex/nextjs"
import { notFound } from "next/navigation"
import { cache } from "react"

import { RatingStars } from "@/components/rating-stars"
import { TestimonialVideo } from "@/components/testimonial-video"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { getInitials } from "@/lib/format"

export const dynamic = "force-dynamic"

const getTestimonial = cache(async (id: string) => {
  const result = await fetchQuery(api.testimonials.getPublic, { id })
  if (!result) notFound()
  return result
})

async function load(params: PageProps<"/t/[[...id]]">["params"]) {
  const { id } = await params
  if (id?.length !== 1) notFound()
  return getTestimonial(id[0])
}

export async function generateMetadata({ params }: PageProps<"/t/[[...id]]">) {
  const { projectName, testimonial } = await load(params)
  return { title: `${testimonial.customerName} on ${projectName}` }
}

export default async function TestimonialPage({
  params,
}: PageProps<"/t/[[...id]]">) {
  const { projectName, testimonial } = await load(params)
  const role = [testimonial.customerTitle, testimonial.customerCompany]
    .filter(Boolean)
    .join(", ")

  return (
    <main className="flex min-h-svh items-center justify-center px-4 py-10 sm:px-8">
      <article className="flex w-full max-w-2xl flex-col gap-8 rounded-md border bg-card p-6 wrap-anywhere sm:gap-10 sm:p-12">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <p className="font-mono text-label font-medium tracking-label text-muted-foreground uppercase">
              Testimonial
            </p>
            <h1 dir="auto" className="text-headline-md tracking-snug">
              {projectName}
            </h1>
          </div>
          {testimonial.rating !== undefined && (
            <RatingStars value={testimonial.rating} />
          )}
        </header>
        <figure className="flex flex-col gap-8 sm:gap-10">
          {testimonial.videoUrl && (
            <TestimonialVideo
              src={testimonial.videoUrl}
              name={testimonial.customerName}
            />
          )}
          <blockquote
            dir="auto"
            className="font-serif text-title leading-quote tracking-snug text-pretty whitespace-pre-line sm:text-headline-lg"
          >
            “{testimonial.text}”
          </blockquote>
          <figcaption className="flex items-center gap-3 border-t pt-6">
            <Avatar className="size-10">
              <AvatarImage src={testimonial.avatarUrl ?? undefined} alt="" />
              <AvatarFallback>
                {getInitials(testimonial.customerName)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p dir="auto" className="font-medium">
                {testimonial.customerName}
              </p>
              {role && (
                <p dir="auto" className="text-sm text-muted-foreground">
                  {role}
                </p>
              )}
            </div>
          </figcaption>
        </figure>
      </article>
    </main>
  )
}
