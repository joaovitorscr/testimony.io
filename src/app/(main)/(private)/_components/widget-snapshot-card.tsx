"use client"

import type { Doc } from "@convex/_generated/dataModel"
import { ArrowRightIcon } from "lucide-react"
import Link from "next/link"

import { useProject } from "@/components/project-context"
import { TestimonialWidget } from "@/components/widgets/testimonial-widget"
import type { WidgetTestimonial } from "@/components/widgets/types"
import { useWidgetSurface } from "@/hooks/use-widget-surface"
import { formatCappedCount } from "@/lib/format"
import { cn } from "@/lib/utils"

/** Compact Cursory product window showing how the widget looks with live quotes. */
export function WidgetSnapshotCard({
  widget,
  approved,
  approvedCount,
  cap,
}: {
  widget: Doc<"widgets"> | null
  approved: WidgetTestimonial[]
  approvedCount: number
  cap: number
}) {
  const { basePath } = useProject()
  const previewQuotes = approved.slice(0, 2)
  const hasPreviewQuotes = widget !== null && previewQuotes.length > 0
  const isDarkSurface = useWidgetSurface(widget?.theme) === "dark"
  const settingsLabel = widget
    ? `${widget.layout} · ${widget.theme}`
    : "embed.testimony.io"

  return (
    <section aria-label="Live widget snapshot" className="flex flex-col gap-3">
      <div className="rounded-md cursory-wash p-4 sm:p-5">
        <div className="flex flex-col overflow-hidden rounded-window bg-chrome shadow-window">
          <div className="flex h-[34px] items-center justify-between gap-3 border-b border-border px-3">
            <span aria-hidden="true" className="flex items-center gap-1.5">
              <span className="size-[9px] rounded-full bg-foreground/20" />
              <span className="size-[9px] rounded-full bg-foreground/20" />
              <span className="size-[9px] rounded-full bg-foreground/20" />
            </span>
            <span className="truncate font-mono text-label text-muted-foreground">
              embed.testimony.io
            </span>
            <span className="hidden shrink-0 font-mono text-label text-muted-foreground sm:inline">
              {settingsLabel}
            </span>
          </div>

          <div className="relative">
            <div
              className={cn(
                "max-h-80 overflow-y-auto p-4 [--tm-font:var(--font-geist)]",
                hasPreviewQuotes
                  ? [
                      "pb-8",
                      isDarkSurface ? "bg-dark-surface" : "bg-light-surface",
                    ]
                  : "bg-panel"
              )}
            >
              {hasPreviewQuotes ? (
                <TestimonialWidget
                  testimonials={previewQuotes}
                  settings={{
                    layout: widget.layout,
                    order: widget.order,
                    theme: widget.theme,
                    accentColor: widget.accentColor,
                    showRating: widget.showRating,
                    showAvatar: widget.showAvatar,
                  }}
                />
              ) : widget?.tagFilter ? (
                <p className="py-4 text-compact text-muted-foreground">
                  No approved testimonials match the selected tag.
                </p>
              ) : (
                <div className="flex flex-col gap-2 py-4">
                  <p className="font-mono text-label tracking-label text-muted-foreground uppercase">
                    Widget preview
                  </p>
                  <p className="font-serif text-quote leading-quote tracking-snug text-pretty text-foreground">
                    &ldquo;Approved testimonials appear here automatically,
                    ready for your site.&rdquo;
                  </p>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Nothing is public until you approve it.
                  </p>
                </div>
              )}
            </div>
            {hasPreviewQuotes && (
              <div
                aria-hidden="true"
                className={cn(
                  "pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-linear-to-t to-transparent",
                  isDarkSurface ? "from-dark-surface" : "from-light-surface"
                )}
              />
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border/80 bg-card px-4 py-2.5">
        <p className="font-mono text-label tracking-wide text-muted-foreground">
          <span className="text-foreground">Widget</span>
          {" · "}
          {widget?.tagFilter ? (
            <span className="[overflow-wrap:anywhere]">
              Tag · <bdi>{widget.tagFilter}</bdi>
            </span>
          ) : approvedCount > 0 ? (
            `${formatCappedCount(approvedCount, cap)} approved`
          ) : (
            "waiting for first approval"
          )}
        </p>
        <Link
          href={`${basePath}/display`}
          className="inline-flex items-center gap-1 text-compact font-medium text-primary underline-offset-4 hover:underline"
        >
          Customize &amp; embed
          <ArrowRightIcon
            className="size-3.5 rtl:rotate-180"
            aria-hidden="true"
          />
        </Link>
      </div>
    </section>
  )
}
