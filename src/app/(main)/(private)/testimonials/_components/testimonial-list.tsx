"use client"

import { api } from "@convex/_generated/api"
import { usePaginatedQuery, useQuery } from "convex/react"
import { SearchIcon } from "lucide-react"
import Link from "next/link"
import { parseAsStringLiteral, useQueryState } from "nuqs"
import { type ReactNode, useDeferredValue, useEffect, useState } from "react"
import { useInView } from "react-intersection-observer"

import { CollectionLink } from "@/components/collection-link"
import { PageHeading } from "@/components/page-heading"
import { useProject } from "@/components/project-context"
import { buttonVariants } from "@/components/ui/button"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { formatCappedCount } from "@/lib/format"

import { AddTestimonialDialog } from "./add-testimonial-dialog"
import { CsvDialog } from "./csv-dialog"
import { PermissionRequests } from "./permission-requests"
import { TestimonialActions } from "./testimonial-actions"
import { type Testimonial, TestimonialCard } from "./testimonial-card"

const STATUSES = ["pending", "approved", "archived"] as const
type Status = (typeof STATUSES)[number]

const LABELS: Record<Status, string> = {
  pending: "Pending",
  approved: "Approved",
  archived: "Archived",
}

const EMPTY: Record<Status, { title: string; description: string }> = {
  pending: {
    title: "You're all caught up",
    description:
      "New testimonials land here first. Nothing shows on your site until you approve it.",
  },
  approved: {
    title: "Nothing approved yet",
    description: "Approve a testimonial to make it available for your widget.",
  },
  archived: {
    title: "Nothing archived",
    description:
      "Archive testimonials you don't want to show. They stay here in case you change your mind.",
  },
}

const GRID = "grid grid-cols-1 gap-3 xl:grid-cols-2"

/** Dashed well for empty and first-run states. */
function EmptyWell({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-4 rounded-md border border-dashed border-border bg-card px-6 py-10 sm:px-10">
      {children}
    </div>
  )
}

/** First-run state: nothing collected yet, so the next step is sharing the link. */
function GetStarted() {
  const { basePath } = useProject()
  return (
    <EmptyWell>
      <div className="flex max-w-xl flex-col gap-1.5">
        <h2 className="font-display text-xl font-normal tracking-snug text-foreground">
          Collect your first testimonial
        </h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Send this link to a happy customer, or put it in an email or your app.
          Their words land here for you to approve, then show up wherever you{" "}
          <Link
            href={`${basePath}/display`}
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            embed the widget
          </Link>
          .
        </p>
      </div>
      <div className="w-full max-w-xl">
        <CollectionLink id="first-run-link" />
      </div>
    </EmptyWell>
  )
}

function EmptyQueue({
  status,
  searching,
}: {
  status: Status
  searching: boolean
}) {
  const { basePath } = useProject()
  return (
    <EmptyWell>
      <div className="flex max-w-md flex-col gap-1.5">
        <h2 className="font-display text-xl font-normal tracking-snug text-foreground">
          {searching ? "No matches" : EMPTY[status].title}
        </h2>
        <p className="text-compact leading-relaxed text-muted-foreground">
          {searching
            ? "No testimonials in this tab match your search. Try another word or clear it."
            : EMPTY[status].description}
        </p>
      </div>
      {status === "approved" && !searching && (
        <Link
          className={buttonVariants({ size: "sm", variant: "outline" })}
          href={`${basePath}/display`}
        >
          Set up the widget
        </Link>
      )}
    </EmptyWell>
  )
}

/** Matches the quote, name, title or company, ignoring case. */
function matches(testimonial: Testimonial, needle: string) {
  return [
    testimonial.text,
    testimonial.customerName,
    testimonial.customerTitle,
    testimonial.customerCompany,
  ].some((part) => part?.toLowerCase().includes(needle) === true)
}

function Queue({ status, search }: { status: Status; search: string }) {
  const { project } = useProject()
  const { ref, inView } = useInView()
  const {
    results,
    status: loading,
    loadMore,
  } = usePaginatedQuery(
    api.testimonials.list,
    { projectId: project._id, status },
    { initialNumItems: 12 }
  )

  useEffect(() => {
    if (inView && loading === "CanLoadMore") {
      loadMore(12)
    }
  }, [inView, loading, loadMore])

  if (loading === "LoadingFirstPage") {
    return (
      <div className={GRID} aria-label="Loading testimonials" aria-busy="true">
        {[1, 2, 3, 4].map((key) => (
          <div key={key} className="rounded-md border border-border/80 bg-card">
            <div className="flex flex-col gap-4 p-6">
              <Skeleton className="h-5 w-24" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-9 w-40" />
            </div>
            <div className="flex justify-end border-t border-border px-3 py-2">
              <Skeleton className="h-8 w-24" />
            </div>
          </div>
        ))}
      </div>
    )
  }

  const visible =
    search === "" ? results : results.filter((item) => matches(item, search))

  if (visible.length === 0 && loading === "Exhausted") {
    return <EmptyQueue status={status} searching={results.length > 0} />
  }

  return (
    <div className="relative flex flex-col gap-6">
      <div className={GRID}>
        {visible.map((testimonial) => (
          <TestimonialCard
            key={testimonial._id}
            testimonial={testimonial}
            actions={<TestimonialActions testimonial={testimonial} />}
          />
        ))}
      </div>
      <div
        ref={ref}
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-72"
      />
      <div className="flex min-h-8 justify-center">
        {(loading === "LoadingMore" || visible.length === 0) && (
          <span className="text-muted-foreground">
            <Spinner />
          </span>
        )}
      </div>
    </div>
  )
}

/** The review queue: pending first, then what is live, then what was set aside. */
export function TestimonialList() {
  const { project } = useProject()
  const counts = useQuery(api.testimonials.counts, { projectId: project._id })
  const [status, setStatus] = useQueryState(
    "status",
    parseAsStringLiteral(STATUSES).withDefault("pending")
  )
  const [search, setSearch] = useState("")
  const query = useDeferredValue(search.trim().toLowerCase())

  function showPending() {
    setSearch("")
    void setStatus("pending")
  }

  const empty =
    counts && counts.pending + counts.approved + counts.archived === 0
  const tabs = (
    <Tabs
      value={status}
      onValueChange={(value) => {
        const next = STATUSES.find((candidate) => candidate === value)
        if (next !== undefined) {
          void setStatus(next)
        }
      }}
    >
      <div className="@container flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <TabsList className="w-full justify-between @sm:w-fit">
          {STATUSES.map((value) => (
            <TabsTrigger
              className="flex-col @sm:flex-row"
              key={value}
              value={value}
            >
              {LABELS[value]}
              <span className="min-w-[2ch] text-xs text-muted-foreground tabular-nums">
                {counts ? formatCappedCount(counts[value], counts.cap) : "…"}
              </span>
            </TabsTrigger>
          ))}
        </TabsList>
        <InputGroup className="h-8.5 lg:max-w-64">
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            enterKeyHint="search"
            aria-label="Search testimonials"
            placeholder="Search testimonials"
            compact
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
            }}
          />
        </InputGroup>
      </div>
      {STATUSES.map((value) => (
        <TabsContent key={value} value={value}>
          {counts?.[value] === 0 ? (
            <EmptyQueue status={value} searching={false} />
          ) : (
            <Queue status={value} search={query} />
          )}
        </TabsContent>
      ))}
    </Tabs>
  )

  return (
    <>
      <PageHeading
        title="Testimonials"
        description="Review what your customers sent. Only approved testimonials appear on your site."
        actions={
          <div key={project._id} className="flex flex-wrap items-center gap-2">
            <CsvDialog onAdded={showPending} />
            <PermissionRequests />
            <AddTestimonialDialog onAdded={showPending} />
          </div>
        }
      />
      {empty ? <GetStarted /> : tabs}
    </>
  )
}
