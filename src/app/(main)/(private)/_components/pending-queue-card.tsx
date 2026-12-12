"use client"

import { ArrowRightIcon } from "lucide-react"
import Link from "next/link"

import { TestimonialActions } from "@/app/(main)/(private)/testimonials/_components/testimonial-actions"
import type { Testimonial } from "@/app/(main)/(private)/testimonials/_components/testimonial-card"
import { useProject } from "@/components/project-context"
import { RatingStars } from "@/components/rating-stars"
import { ReviewVideo } from "@/components/review-video"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { buttonVariants } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { formatCappedCount, formatShortDate, getInitials } from "@/lib/format"
import { cn } from "@/lib/utils"

function PendingRow({
  testimonial,
  readOnly,
}: {
  testimonial: Testimonial
  readOnly: boolean
}) {
  const role = [testimonial.customerTitle, testimonial.customerCompany]
    .filter((part) => part !== undefined && part !== "")
    .join(", ")

  return (
    <li className="flex flex-col gap-3 px-6 py-4">
      <div className="flex flex-wrap items-start justify-between gap-2 sm:items-center">
        <div className="flex min-w-0 flex-[1_1_13rem] items-start gap-2.5 sm:items-center">
          <Avatar className="size-6">
            <AvatarImage src={testimonial.avatarUrl ?? undefined} alt="" />
            <AvatarFallback>
              {getInitials(testimonial.customerName, 1)}
            </AvatarFallback>
          </Avatar>
          <div className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-baseline sm:gap-1.5">
            <span
              dir="auto"
              title={testimonial.customerName}
              className={cn(
                "truncate text-compact font-medium text-foreground",
                role !== "" && "sm:max-w-[65%]"
              )}
            >
              {testimonial.customerName}
            </span>
            {role !== "" && (
              <span
                dir="auto"
                title={role}
                className="min-w-0 truncate text-xs text-muted-foreground sm:flex-1"
              >
                <span aria-hidden="true" className="hidden sm:inline">
                  ·{" "}
                </span>
                {role}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {testimonial.rating !== undefined && (
            <RatingStars value={testimonial.rating} />
          )}
          <time
            className="font-mono text-label text-muted-foreground tabular-nums"
            dateTime={new Date(testimonial._creationTime).toISOString()}
          >
            {formatShortDate(testimonial._creationTime)}
          </time>
        </div>
      </div>

      {testimonial.videoUrl && (
        <ReviewVideo
          src={testimonial.videoUrl}
          name={testimonial.customerName}
        />
      )}
      <blockquote
        dir="auto"
        className="line-clamp-3 text-sm leading-relaxed text-pretty [overflow-wrap:anywhere] whitespace-pre-line text-foreground"
      >
        {testimonial.text}
      </blockquote>

      <div className="flex flex-wrap items-center gap-1.5">
        <TestimonialActions
          testimonial={testimonial}
          compact
          readOnly={readOnly}
        />
      </div>
    </li>
  )
}

/** Inline review queue for the newest pending testimonials on the dashboard. */
export function PendingQueueCard({
  pending,
  totalPending,
  cap,
  readOnly = false,
}: {
  readOnly?: boolean
  pending: Testimonial[]
  totalPending: number
  cap: number
}) {
  const { basePath } = useProject()
  return (
    <Card variant="flush">
      <CardHeader variant="bordered">
        <CardTitle>Needs review</CardTitle>
        <CardDescription>
          {totalPending > 0
            ? "Approve quotes to publish them, or archive what you want to keep private."
            : "New customer submissions arrive here before anything goes live."}
        </CardDescription>
        <CardAction>
          <Link
            href={`${basePath}/testimonials?status=pending`}
            className="inline-flex items-center gap-1 text-compact font-medium text-primary underline-offset-4 hover:underline"
          >
            Review queue
            <ArrowRightIcon
              className="size-3.5 rtl:rotate-180"
              aria-hidden="true"
            />
          </Link>
        </CardAction>
      </CardHeader>

      {pending.length > 0 ? (
        <ul className="divide-y divide-border">
          {pending.map((testimonial) => (
            <PendingRow
              readOnly={readOnly}
              key={testimonial._id}
              testimonial={testimonial}
            />
          ))}
        </ul>
      ) : (
        <div className="flex flex-col items-start gap-3 px-6 py-8">
          <div className="flex flex-col gap-1">
            <p className="text-sm font-medium text-foreground">
              You&apos;re all caught up
            </p>
            <p className="text-compact text-muted-foreground">
              No pending testimonials waiting for review right now.
            </p>
          </div>
          <Link
            href={`${basePath}/testimonials?status=approved`}
            className={buttonVariants({
              variant: "outline",
              size: "sm",
              className: "h-auto max-w-full whitespace-normal",
            })}
          >
            Browse approved testimonials
          </Link>
        </div>
      )}

      {totalPending > pending.length && (
        <CardFooter variant="muted">
          <div className="flex w-full flex-wrap items-center justify-between gap-3">
            <span>
              Showing {pending.length} newest of{" "}
              {formatCappedCount(totalPending, cap)} pending.
            </span>
            <Link
              href={`${basePath}/testimonials?status=pending`}
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              Review all
            </Link>
          </div>
        </CardFooter>
      )}
    </Card>
  )
}
