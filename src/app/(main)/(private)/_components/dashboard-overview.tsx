"use client"

import { api } from "@convex/_generated/api"
import { DEFAULT_PROMPT } from "@convex/lib/collect"
import { usePaginatedQuery, useQuery } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { format } from "date-fns"
import { ArrowRightIcon } from "lucide-react"
import type { Route } from "next"
import Link from "next/link"
import type { ReactNode } from "react"

import { CollectionLink } from "@/components/collection-link"
import { useProject } from "@/components/project-context"
import { RatingStars } from "@/components/rating-stars"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

import { PendingQueueCard } from "./pending-queue-card"
import { WidgetSnapshotCard } from "./widget-snapshot-card"

type Counts = FunctionReturnType<typeof api.testimonials.counts>
type ApprovedTestimonial = FunctionReturnType<
  typeof api.testimonials.listApproved
>[number]

interface RatingSummary {
  average: number
  count: number
}

function formatCount(value: number, cap: number) {
  return value >= cap ? `${cap}+` : String(value)
}

function computeRating(approved: ApprovedTestimonial[]): RatingSummary | null {
  let sum = 0
  let count = 0
  for (const item of approved) {
    if (item.rating !== undefined) {
      sum += item.rating
      count += 1
    }
  }
  if (count === 0) {
    return null
  }
  return { average: Math.round((sum / count) * 10) / 10, count }
}

function MetricCard({
  href,
  label,
  indicator,
  value,
  detail,
  monoDetail = false,
}: {
  href: Route
  label: string
  indicator?: "primary" | "success" | "muted"
  value: ReactNode
  detail: string
  monoDetail?: boolean
}) {
  return (
    <Link
      href={href}
      className="group flex flex-col justify-between gap-3 rounded-md border border-border/80 bg-card p-5 transition-colors hover:border-foreground/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-label font-medium tracking-label text-muted-foreground uppercase">
          {label}
        </span>
        {indicator !== undefined && (
          <span
            aria-hidden="true"
            className={cn(
              "size-1.5 shrink-0 rounded-full",
              indicator === "primary" && "bg-primary",
              indicator === "success" && "bg-success",
              indicator === "muted" && "bg-muted-foreground/40"
            )}
          />
        )}
      </div>

      <div className="font-display text-headline-lg leading-none font-normal tracking-headline text-foreground tabular-nums">
        {value}
      </div>

      <p
        className={cn(
          "truncate text-muted-foreground",
          monoDetail ? "font-mono text-label" : "text-xs"
        )}
      >
        {detail}
      </p>
    </Link>
  )
}

function MetricsStrip({
  counts,
  rating,
}: {
  counts: Counts
  rating: RatingSummary | null
}) {
  const { project } = useProject()

  return (
    <section
      aria-label="Project summary"
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
    >
      <MetricCard
        href="/testimonials?status=pending"
        label="Pending review"
        indicator={counts.pending > 0 ? "primary" : undefined}
        value={formatCount(counts.pending, counts.cap)}
        detail={
          counts.pending > 0
            ? "Waiting for your approval"
            : "Review queue is clear"
        }
      />

      <MetricCard
        href="/testimonials?status=approved"
        label="Approved"
        indicator={counts.approved > 0 ? "success" : undefined}
        value={formatCount(counts.approved, counts.cap)}
        detail={
          counts.approved > 0
            ? "Live on your widget and API"
            : "Nothing published yet"
        }
      />

      <MetricCard
        href="/testimonials?status=approved"
        label="Avg. rating"
        value={
          rating === null ? (
            "—"
          ) : (
            <>
              {rating.average.toFixed(1)}
              <span className="ml-1 text-base text-muted-foreground">/5</span>
            </>
          )
        }
        detail={
          rating === null
            ? "From approved ratings"
            : `Across ${rating.count} rated ${rating.count === 1 ? "quote" : "quotes"}`
        }
      />

      <MetricCard
        href="/collect"
        label="Collection"
        indicator={project.isCollecting ? "success" : "muted"}
        value={project.isCollecting ? "Active" : "Paused"}
        detail={`/c/${project.slug}`}
        monoDetail
      />
    </section>
  )
}

function GetStartedCard() {
  const { project } = useProject()
  const activePrompt = project.prompt ?? DEFAULT_PROMPT

  return (
    <Card variant="flush">
      <CardHeader variant="bordered">
        <CardTitle>Collect your first testimonial</CardTitle>
        <CardDescription>
          Three steps from a shareable link to live customer quotes on your
          site.
        </CardDescription>
      </CardHeader>

      <ol className="divide-y divide-border">
        <li className="flex flex-col gap-3 px-6 py-5">
          <div className="flex items-baseline gap-3">
            <span className="font-mono text-label font-medium tracking-label text-primary">
              01
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <p className="text-sm font-medium text-foreground">
                Share your collection link
              </p>
              <p className="text-compact leading-relaxed text-muted-foreground">
                Send it to a happy customer, or drop it in an onboarding email
                or your app.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 sm:pl-7">
            <CollectionLink id="dashboard-first-run-link" />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span className="min-w-0 truncate">
                Prompt: &ldquo;{activePrompt}&rdquo;
              </span>
              <Link
                href="/collect"
                className="shrink-0 font-medium text-primary underline-offset-4 hover:underline"
              >
                Edit question
              </Link>
            </div>
          </div>
        </li>

        <li className="flex items-baseline gap-3 px-6 py-5">
          <span className="font-mono text-label font-medium tracking-label text-muted-foreground">
            02
          </span>
          <div className="flex flex-col gap-1">
            <p className="text-sm font-medium text-foreground">
              Review incoming quotes
            </p>
            <p className="text-compact leading-relaxed text-muted-foreground">
              Every submission lands in Pending first. Nothing shows on your
              site until you approve it.
            </p>
          </div>
        </li>

        <li className="flex items-baseline gap-3 px-6 py-5">
          <span className="font-mono text-label font-medium tracking-label text-muted-foreground">
            03
          </span>
          <div className="flex flex-1 flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col gap-1">
              <p className="text-sm font-medium text-foreground">
                Add the widget to your site
              </p>
              <p className="text-compact leading-relaxed text-muted-foreground">
                Pick a layout and theme, then paste one snippet or fetch via the
                JSON API.
              </p>
            </div>
            <Link
              href="/display"
              className="inline-flex items-center gap-1 text-compact font-medium text-primary underline-offset-4 hover:underline"
            >
              Configure widget
              <ArrowRightIcon className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </li>
      </ol>
    </Card>
  )
}

function ApprovedQuotesCard({ approved }: { approved: ApprovedTestimonial[] }) {
  return (
    <Card variant="flush">
      <CardHeader variant="bordered">
        <CardTitle>Recently approved</CardTitle>
        <CardDescription>
          Live quotes currently served by your embed and public API.
        </CardDescription>
        <CardAction>
          <Link
            href="/testimonials?status=approved"
            className="inline-flex items-center gap-1 text-compact font-medium text-primary underline-offset-4 hover:underline"
          >
            Manage all
            <ArrowRightIcon className="size-3.5" aria-hidden="true" />
          </Link>
        </CardAction>
      </CardHeader>

      <ul className="divide-y divide-border">
        {approved.map((testimonial) => {
          const role = [testimonial.customerTitle, testimonial.customerCompany]
            .filter((part) => part !== undefined && part !== "")
            .join(", ")

          return (
            <li
              key={testimonial._id}
              className="flex flex-col gap-2.5 px-6 py-4"
            >
              <blockquote className="line-clamp-2 text-compact leading-relaxed text-pretty [overflow-wrap:anywhere] text-foreground">
                {testimonial.text}
              </blockquote>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <Avatar className="size-6">
                    <AvatarImage
                      src={testimonial.avatarUrl ?? undefined}
                      alt=""
                    />
                    <AvatarFallback>
                      {testimonial.customerName.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <p className="truncate text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">
                      {testimonial.customerName}
                    </span>
                    {role !== "" && ` · ${role}`}
                    {" · "}
                    <time
                      className="font-mono text-label tabular-nums"
                      dateTime={new Date(
                        testimonial._creationTime
                      ).toISOString()}
                    >
                      {format(testimonial._creationTime, "MMM d")}
                    </time>
                  </p>
                </div>

                {testimonial.rating !== undefined && (
                  <RatingStars value={testimonial.rating} />
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}

function ShareLinkCard() {
  const { project } = useProject()
  const activePrompt = project.prompt ?? DEFAULT_PROMPT

  return (
    <Card variant="flush">
      <CardHeader variant="compact">
        <CardTitle>Collection link</CardTitle>
        <CardDescription>
          One reusable link for every customer. Nothing goes live until you
          approve it.
        </CardDescription>
        <CardAction>
          <Badge variant={project.isCollecting ? "mint" : "secondary"}>
            {project.isCollecting ? "Active" : "Paused"}
          </Badge>
        </CardAction>
      </CardHeader>

      <CardContent variant="compact">
        <div className="flex flex-col gap-3">
          <CollectionLink id="dashboard-collection-link" />
          <p className="rounded-sm border border-border bg-panel px-3 py-2 text-xs leading-relaxed text-muted-foreground">
            <span className="font-mono text-2xs font-medium tracking-label uppercase">
              Prompt
            </span>
            {" · "}
            <span className="text-foreground">{activePrompt}</span>
          </p>
        </div>
      </CardContent>

      <CardFooter variant="muted">
        <div className="flex w-full flex-wrap items-center justify-between gap-3">
          <span>
            {project.isCollecting
              ? "Form is accepting new responses."
              : "Form is currently paused."}
          </span>
          <Link
            href="/collect"
            className="inline-flex shrink-0 items-center gap-1 font-medium text-primary underline-offset-4 hover:underline"
          >
            Edit form
            <ArrowRightIcon className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </CardFooter>
    </Card>
  )
}

function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((key) => (
          <Skeleton key={key} className="h-32 w-full" />
        ))}
      </div>
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <Skeleton className="h-72 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    </div>
  )
}

/** First-page dashboard: summary metrics, inline review queue, link, and live widget snapshot. */
export function DashboardOverview() {
  const { project } = useProject()
  const counts = useQuery(api.testimonials.counts, { projectId: project._id })
  const approved = useQuery(api.testimonials.listApproved, {
    projectId: project._id,
    order: "newest",
  })
  const widget = useQuery(api.widgets.get, { projectId: project._id })
  const { results: recentPending, status: pendingStatus } = usePaginatedQuery(
    api.testimonials.list,
    { projectId: project._id, status: "pending" },
    { initialNumItems: 4 }
  )

  if (
    counts === undefined ||
    approved === undefined ||
    widget === undefined ||
    pendingStatus === "LoadingFirstPage"
  ) {
    return <DashboardSkeleton />
  }

  const total = counts.pending + counts.approved + counts.archived
  const rating = computeRating(approved)
  const recentApproved = approved.slice(0, 3)

  return (
    <div className="flex flex-col gap-6">
      <MetricsStrip counts={counts} rating={rating} />

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-6">
          {total === 0 ? (
            <GetStartedCard />
          ) : (
            <>
              <PendingQueueCard
                pending={recentPending}
                totalPending={counts.pending}
                cap={counts.cap}
              />
              {recentApproved.length > 0 && (
                <ApprovedQuotesCard approved={recentApproved} />
              )}
            </>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          {total > 0 && <ShareLinkCard />}
          <WidgetSnapshotCard
            widget={widget}
            approved={approved}
            approvedCount={counts.approved}
            cap={counts.cap}
          />
        </div>
      </div>
    </div>
  )
}
