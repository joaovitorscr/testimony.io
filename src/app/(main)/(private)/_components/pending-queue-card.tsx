"use client"

import { api } from "@convex/_generated/api"
import { useMutation } from "convex/react"
import { format } from "date-fns"
import { ArchiveIcon, ArrowRightIcon, CheckIcon } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { toast } from "sonner"

import type { Testimonial } from "@/app/(main)/(private)/testimonials/_components/testimonial-card"
import { RatingStars } from "@/components/rating-stars"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

type TargetStatus = "approved" | "archived"

const STATUS_TOAST: Record<TargetStatus, string> = {
  approved: "Approved. It joins your widget within about a minute.",
  archived: "Archived. It won't show on your site.",
}

function formatCount(value: number, cap: number) {
  return value >= cap ? `${cap}+` : String(value)
}

function PendingRow({ testimonial }: { testimonial: Testimonial }) {
  const setStatus = useMutation(api.testimonials.setStatus)
  const [updating, setUpdating] = useState(false)
  const role = [testimonial.customerTitle, testimonial.customerCompany]
    .filter((part) => part !== undefined && part !== "")
    .join(", ")

  const move = async (status: TargetStatus) => {
    setUpdating(true)
    try {
      await setStatus({ id: testimonial._id, status })
      toast.success(STATUS_TOAST[status], {
        action: {
          label: "Undo",
          onClick: () => {
            void setStatus({ id: testimonial._id, status: "pending" })
          },
        },
      })
    } catch {
      toast.error("Couldn't update the testimonial")
      setUpdating(false)
    }
  }

  return (
    <li className="flex flex-col gap-3 px-6 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <Avatar className="size-6">
            <AvatarImage src={testimonial.avatarUrl ?? undefined} alt="" />
            <AvatarFallback>
              {testimonial.customerName.charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="flex min-w-0 items-baseline gap-1.5">
            <span className="truncate text-compact font-medium text-foreground">
              {testimonial.customerName}
            </span>
            {role !== "" && (
              <span className="hidden truncate text-xs text-muted-foreground sm:inline">
                · {role}
              </span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          {testimonial.rating !== undefined && (
            <RatingStars value={testimonial.rating} />
          )}
          <time
            className="font-mono text-label text-muted-foreground tabular-nums"
            dateTime={new Date(testimonial._creationTime).toISOString()}
          >
            {format(testimonial._creationTime, "MMM d")}
          </time>
        </div>
      </div>

      <blockquote className="line-clamp-3 text-sm leading-relaxed text-pretty [overflow-wrap:anywhere] whitespace-pre-line text-foreground">
        {testimonial.text}
      </blockquote>

      <div className="flex items-center gap-1.5">
        <Button
          type="button"
          size="xs"
          disabled={updating}
          onClick={() => {
            void move("approved")
          }}
        >
          <CheckIcon data-icon="inline-start" aria-hidden="true" />
          Approve
        </Button>
        <Button
          type="button"
          variant="ghost-muted"
          size="xs"
          disabled={updating}
          onClick={() => {
            void move("archived")
          }}
        >
          <ArchiveIcon data-icon="inline-start" aria-hidden="true" />
          Archive
        </Button>
      </div>
    </li>
  )
}

/** Inline review queue for the newest pending testimonials on the dashboard. */
export function PendingQueueCard({
  pending,
  totalPending,
  cap,
}: {
  pending: Testimonial[]
  totalPending: number
  cap: number
}) {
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
            href="/testimonials?status=pending"
            className="inline-flex items-center gap-1 text-compact font-medium text-primary underline-offset-4 hover:underline"
          >
            Review queue
            <ArrowRightIcon className="size-3.5" aria-hidden="true" />
          </Link>
        </CardAction>
      </CardHeader>

      {pending.length > 0 ? (
        <ul className="divide-y divide-border">
          {pending.map((testimonial) => (
            <PendingRow key={testimonial._id} testimonial={testimonial} />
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
            href="/testimonials?status=approved"
            className={buttonVariants({ variant: "outline", size: "sm" })}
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
              {formatCount(totalPending, cap)} pending.
            </span>
            <Link
              href="/testimonials?status=pending"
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
