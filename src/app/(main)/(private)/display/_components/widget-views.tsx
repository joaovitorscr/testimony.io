"use client"

import { api } from "@convex/_generated/api"
import type { Id } from "@convex/_generated/dataModel"
import { DAY, viewWeek } from "@convex/lib/analytics"
import { useQuery } from "convex/react"
import { useEffect, useState } from "react"

import { formatNumber } from "@/lib/format"

const date = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
})

export function WidgetViews({ widgetId }: { widgetId: Id<"widgets"> }) {
  const views = useQuery(api.widgets.getViews, { widgetId })
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const midnight = (Math.floor(now / DAY) + 1) * DAY
    const timer = setTimeout(() => setNow(Date.now()), midnight - Date.now())
    return () => clearTimeout(timer)
  }, [now])

  if (views === null) {
    return null
  }

  const days = viewWeek(now, views?.days)
  const week = days.reduce((sum, { count }) => sum + count, 0)

  return (
    <section
      aria-label="Widget views"
      aria-busy={views === undefined}
      className="@container flex flex-col gap-4 rounded-md border border-border bg-card px-5 py-4 tabular-nums"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-headline-md">
          {views ? formatNumber(views.total) : "—"}{" "}
          {views?.total === 1 ? "total view" : "total views"}
        </h2>
        <p className="text-compact text-muted-foreground">
          Approximate embed views include repeat visits. Dates are in UTC.
        </p>
      </div>
      <dl className="grid grid-cols-4 gap-y-3 text-sm @2xl:grid-cols-8 @2xl:text-base">
        <div>
          <dt className="font-mono text-label text-muted-foreground">7 days</dt>
          <dd>{views ? formatNumber(week) : "—"}</dd>
        </div>
        {days.map(({ day, count }) => (
          <div key={day} className="border-l border-border text-center">
            <dt className="font-mono text-label text-muted-foreground">
              {date.format(day)}
            </dt>
            <dd>{views ? formatNumber(count) : "—"}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
