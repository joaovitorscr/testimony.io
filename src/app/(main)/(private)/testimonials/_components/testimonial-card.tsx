import type { api } from "@convex/_generated/api"
import type { FunctionReturnType } from "convex/server"
import { format } from "date-fns"
import { PinIcon } from "lucide-react"
import type { ReactNode } from "react"

import { RatingStars } from "@/components/rating-stars"
import { ReviewVideo } from "@/components/review-video"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { getInitials } from "@/lib/format"

import { EditTags } from "./edit-tags"
import { SocialImageDialog } from "./social-image-dialog"

export type Testimonial = FunctionReturnType<
  typeof api.testimonials.list
>["page"][number]

const STATUS_BADGE = {
  pending: { label: "Pending", variant: "warning" },
  approved: { label: "Approved", variant: "mint" },
  archived: { label: "Archived", variant: "secondary" },
} as const satisfies Record<
  Testimonial["status"],
  { label: string; variant: string }
>

/** One quote in the review grid: rating, the words, who said it, then `actions`. */
export function TestimonialCard({
  testimonial,
  actions,
}: {
  testimonial: Testimonial
  actions: ReactNode
}) {
  const role = [testimonial.customerTitle, testimonial.customerCompany]
    .filter((part) => part !== undefined && part !== "")
    .join(", ")
  const badge = STATUS_BADGE[testimonial.status]
  const source =
    testimonial.customerConsent?.source ?? testimonial.manualEntry?.source

  return (
    <article className="flex flex-col rounded-md border border-border/80 bg-card">
      <div className="flex flex-1 flex-col gap-4 p-6">
        <div className="flex items-center justify-between gap-3">
          {testimonial.rating === undefined ? (
            <span className="font-mono text-label text-muted-foreground">
              No rating
            </span>
          ) : (
            <RatingStars value={testimonial.rating} />
          )}
          <Badge variant={badge.variant}>
            {testimonial.featured && <PinIcon aria-hidden="true" />}
            {testimonial.featured ? "Featured" : badge.label}
          </Badge>
        </div>

        {testimonial.videoUrl && (
          <ReviewVideo
            src={testimonial.videoUrl}
            name={testimonial.customerName}
          />
        )}
        <blockquote
          dir="auto"
          className="text-lead leading-relaxed text-pretty [overflow-wrap:anywhere] whitespace-pre-line text-foreground"
        >
          {testimonial.text}
        </blockquote>

        {testimonial.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {testimonial.tags.map((tag) => (
              <Badge key={tag} variant="outline" className="max-w-full">
                <span className="truncate">{tag}</span>
              </Badge>
            ))}
          </div>
        )}

        <div className="mt-auto flex items-center gap-3 pt-1">
          <Avatar className="size-7">
            <AvatarImage src={testimonial.avatarUrl ?? undefined} alt="" />
            <AvatarFallback>
              {getInitials(testimonial.customerName, 1)}
            </AvatarFallback>
          </Avatar>
          <div dir="auto" className="flex min-w-0 flex-col">
            <p className="text-xs font-medium [overflow-wrap:anywhere] text-foreground">
              {testimonial.customerName}
            </p>
            <p className="text-xs [overflow-wrap:anywhere] text-muted-foreground">
              {role === "" ? "" : `${role} · `}
              <time
                className="font-mono text-label whitespace-nowrap tabular-nums"
                dateTime={new Date(testimonial._creationTime).toISOString()}
              >
                {format(testimonial._creationTime, "MMM d, yyyy")}
              </time>
            </p>
          </div>
        </div>
        {(testimonial.manualEntry || testimonial.customerConsent) && (
          <div className="flex flex-col gap-1 text-xs text-muted-foreground">
            <p>
              {testimonial.customerConsent
                ? "Customer gave permission for website use"
                : testimonial.manualEntry?.via === "googleSheets"
                  ? "Imported from Google Sheets · Permission confirmed"
                  : "Added manually · Permission confirmed"}
            </p>
            {source && (
              <p className="[overflow-wrap:anywhere]">
                Private source · <bdi>{source}</bdi>
              </p>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-1.5 border-t border-border bg-panel/60 px-3 py-2">
        <EditTags testimonial={testimonial} />
        {testimonial.status === "approved" && (
          <SocialImageDialog testimonial={testimonial} />
        )}
        {actions}
      </div>
    </article>
  )
}
