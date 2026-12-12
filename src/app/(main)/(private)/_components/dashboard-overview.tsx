"use client"

import { api } from "@convex/_generated/api"
import type { Doc } from "@convex/_generated/dataModel"
import { DEFAULT_PROMPT } from "@convex/lib/collect"
import { useQuery } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { ArrowRightIcon } from "lucide-react"
import type { Route } from "next"
import Link from "next/link"
import { lazy, Suspense, type ReactNode } from "react"

import type { Testimonial } from "@/app/(main)/(private)/testimonials/_components/testimonial-card"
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
import {
  formatCappedCount,
  formatNumber,
  formatShortDate,
  getInitials,
} from "@/lib/format"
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

function MetricCard<T extends string>({
  href,
  label,
  indicator,
  value,
  detail,
  monoDetail = false,
}: {
  href: Route<T>
  label: string
  indicator?: "primary" | "success" | "muted"
  value: ReactNode
  detail: string
  monoDetail?: boolean
}) {
  return (
    <Link
      href={href}
      className="group flex min-w-0 flex-col justify-between gap-3 rounded-md border border-border/80 bg-card p-5 transition-colors hover:border-foreground/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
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

      <div className="font-display text-headline-lg leading-none font-normal tracking-headline [overflow-wrap:anywhere] text-foreground tabular-nums">
        {value}
      </div>

      <p
        title={detail}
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
  rating: RatingSummary | null | undefined
}) {
  const { project, basePath } = useProject()
  const isApprovedCapped = counts.approved >= counts.cap

  return (
    <section
      aria-label="Project summary"
      className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))] gap-3"
    >
      <MetricCard
        href={`${basePath}/testimonials?status=pending`}
        label="Pending review"
        indicator={counts.pending > 0 ? "primary" : undefined}
        value={formatCappedCount(counts.pending, counts.cap)}
        detail={
          counts.pending > 0
            ? "Waiting for your approval"
            : "Review queue is clear"
        }
      />

      <MetricCard
        href={`${basePath}/testimonials?status=approved`}
        label="Approved"
        indicator={counts.approved > 0 ? "success" : undefined}
        value={formatCappedCount(counts.approved, counts.cap)}
        detail={
          counts.approved > 0
            ? "Available for your widget"
            : "Nothing published yet"
        }
      />

      <MetricCard
        href={`${basePath}/testimonials?status=approved`}
        label="Avg. rating"
        value={
          rating === undefined ? (
            <Skeleton className="h-[1em] w-16" />
          ) : rating === null ? (
            "—"
          ) : (
            <>
              {rating.average.toFixed(1)}
              <span className="ms-1 text-base text-muted-foreground">/5</span>
            </>
          )
        }
        detail={
          !rating
            ? "From approved ratings"
            : `Across ${isApprovedCapped ? "latest " : ""}${formatNumber(rating.count)} rated ${rating.count === 1 ? "quote" : "quotes"}`
        }
      />

      <MetricCard
        href={`${basePath}/collect`}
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
  const { project, basePath } = useProject()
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

          <div className="flex flex-col gap-2.5 sm:ps-7">
            <CollectionLink id="dashboard-first-run-link" />
            <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
              <span
                dir="auto"
                title={activePrompt}
                className="min-w-0 flex-1 truncate"
              >
                Prompt: &ldquo;{activePrompt}&rdquo;
              </span>
              <Link
                href={`${basePath}/collect`}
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
              href={`${basePath}/display`}
              className="inline-flex items-center gap-1 text-compact font-medium text-primary underline-offset-4 hover:underline"
            >
              Configure widget
              <ArrowRightIcon
                className="size-3.5 rtl:rotate-180"
                aria-hidden="true"
              />
            </Link>
          </div>
        </li>
      </ol>
    </Card>
  )
}

function ApprovedQuotesCard({ approved }: { approved: ApprovedTestimonial[] }) {
  const { basePath } = useProject()
  return (
    <Card variant="flush">
      <CardHeader variant="bordered">
        <CardTitle>Recently approved</CardTitle>
        <CardDescription>Latest approvals, newest first.</CardDescription>
        <CardAction>
          <Link
            href={`${basePath}/testimonials?status=approved`}
            className="inline-flex items-center gap-1 text-compact font-medium text-primary underline-offset-4 hover:underline"
          >
            Manage all
            <ArrowRightIcon
              className="size-3.5 rtl:rotate-180"
              aria-hidden="true"
            />
          </Link>
        </CardAction>
      </CardHeader>

      <ul className="divide-y divide-border">
        {approved.map((testimonial) => {
          const role = [testimonial.customerTitle, testimonial.customerCompany]
            .filter((part) => part !== undefined && part !== "")
            .join(", ")
          const attribution =
            role !== ""
              ? `${testimonial.customerName} · ${role}`
              : testimonial.customerName

          return (
            <li
              key={testimonial._id}
              className="flex flex-col gap-2.5 px-6 py-4"
            >
              <blockquote
                dir="auto"
                className="line-clamp-2 text-compact leading-relaxed text-pretty [overflow-wrap:anywhere] whitespace-pre-line text-foreground"
              >
                {testimonial.text}
              </blockquote>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 flex-[1_1_12rem] items-center gap-2">
                  <Avatar className="size-6">
                    <AvatarImage
                      src={testimonial.avatarUrl ?? undefined}
                      alt=""
                    />
                    <AvatarFallback>
                      {getInitials(testimonial.customerName, 1)}
                    </AvatarFallback>
                  </Avatar>
                  <p
                    title={attribution}
                    className="min-w-0 truncate text-xs text-muted-foreground"
                  >
                    <span dir="auto" className="font-medium text-foreground">
                      {testimonial.customerName}
                    </span>
                    {role !== "" && <span dir="auto">{` · ${role}`}</span>}
                  </p>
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
            </li>
          )
        })}
      </ul>
    </Card>
  )
}

function ShareLinkCard() {
  const { project, basePath } = useProject()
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
          <p className="rounded-sm border border-border bg-panel px-3 py-2 text-xs leading-relaxed [overflow-wrap:anywhere] text-muted-foreground">
            <span className="font-mono text-2xs font-medium tracking-label uppercase">
              Prompt
            </span>
            {" · "}
            <span dir="auto" className="text-foreground">
              {activePrompt}
            </span>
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
            href={`${basePath}/collect`}
            className="inline-flex shrink-0 items-center gap-1 font-medium text-primary underline-offset-4 hover:underline"
          >
            Edit form
            <ArrowRightIcon
              className="size-3.5 rtl:rotate-180"
              aria-hidden="true"
            />
          </Link>
        </div>
      </CardFooter>
    </Card>
  )
}

function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))] gap-3">
        {[1, 2, 3, 4].map((key) => (
          <Skeleton key={key} className="h-[8.25rem] w-full" />
        ))}
      </div>
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <Skeleton className="h-72 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    </div>
  )
}

export function DashboardContent({
  counts,
  approved,
  widget,
  recentPending,
  widgetQuotes,
  readOnly = false,
}: {
  readOnly?: boolean
  widgetQuotes?: ApprovedTestimonial[]
  counts: Counts
  approved: ApprovedTestimonial[] | undefined
  widget: Doc<"widgets"> | null | undefined
  recentPending: Testimonial[] | undefined
}) {
  const total = counts.pending + counts.approved + counts.archived
  const rating = approved && computeRating(approved)
  const preview = widget?.tagFilter
    ? widgetQuotes
    : widget?.order !== "oldest"
      ? approved
      : counts.approved < counts.cap
        ? approved?.slice(-2).reverse()
        : widgetQuotes

  return (
    <div className="flex flex-col gap-6">
      <MetricsStrip counts={counts} rating={rating} />

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-6">
          {total === 0 ? (
            <GetStartedCard />
          ) : (
            <>
              {recentPending ? (
                <PendingQueueCard
                  readOnly={readOnly}
                  pending={recentPending.slice(0, 4)}
                  totalPending={counts.pending}
                  cap={counts.cap}
                />
              ) : (
                <Skeleton className="h-72 w-full" />
              )}
              {approved && approved.length > 0 && (
                <ApprovedQuotesCard approved={approved.slice(0, 3)} />
              )}
            </>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          {total > 0 && <ShareLinkCard />}
          {widget === undefined || preview === undefined ? (
            <Skeleton className="h-72 w-full" />
          ) : (
            <WidgetSnapshotCard
              widget={widget}
              approved={preview}
              approvedCount={
                widget?.tagFilter ? preview.length : counts.approved
              }
              cap={counts.cap}
            />
          )}
        </div>
      </div>
    </div>
  )
}

function LiveDashboardOverview() {
  const { project } = useProject()
  const counts = useQuery(api.testimonials.counts, { projectId: project._id })
  const approved = useQuery(api.testimonials.listApproved, {
    projectId: project._id,
    order: "newest",
  })
  const widget = useQuery(api.widgets.get, { projectId: project._id })
  const widgetQuotes = useQuery(
    api.testimonials.listApproved,
    widget?.tagFilter ||
      (widget?.order === "oldest" && counts && counts.approved >= counts.cap)
      ? {
          projectId: project._id,
          order: widget.order,
          tagFilter: widget.tagFilter,
        }
      : "skip"
  )
  const pending = useQuery(api.testimonials.list, {
    projectId: project._id,
    status: "pending",
    paginationOpts: { numItems: 4, cursor: null },
  })

  if (counts === undefined) {
    return <DashboardSkeleton />
  }

  return (
    <DashboardContent
      counts={counts}
      approved={approved}
      widget={widget}
      recentPending={pending?.page}
      widgetQuotes={widgetQuotes}
    />
  )
}

const DevDashboard =
  process.env.NODE_ENV === "development"
    ? lazy(() => import("./dashboard-dev-toggle"))
    : null

/** First-page dashboard with an optional fixture switcher in development. */
export function DashboardOverview() {
  if (DevDashboard) {
    return (
      <Suspense fallback={<DashboardSkeleton />}>
        <DevDashboard>
          <LiveDashboardOverview />
        </DevDashboard>
      </Suspense>
    )
  }
  return <LiveDashboardOverview />
}
