"use client"

import { api } from "@convex/_generated/api"
import { DAY, VIEW_RANGES, viewReport } from "@convex/lib/analytics"
import { useQuery } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { ChevronDownIcon, DownloadIcon } from "lucide-react"
import { useEffect, useState } from "react"

import { Button } from "@/components/ui/button"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatNumber } from "@/lib/format"
import { cn } from "@/lib/utils"
import {
  comparisonLabel,
  dailyViewsCsv,
  type ViewReport,
} from "@/lib/widget-views"

type Widgets = FunctionReturnType<typeof api.widgets.list>
type WidgetReport = ViewReport & { widget: Widgets[number]; total: number }

const date = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
})

export function WidgetViews({
  widget,
  widgets,
}: {
  widget: Widgets[number]
  widgets: Widgets
}) {
  const [range, setRange] = useState<(typeof VIEW_RANGES)[number]>(7)
  const [compareId, setCompareId] = useState("none")
  const others = widgets.filter((item) => item._id !== widget._id)
  const peer = others.find((item) => item._id === compareId)
  const views = useQuery(api.widgets.getViews, { widgetId: widget._id })
  const comparison = useQuery(
    api.widgets.getViews,
    peer ? { widgetId: peer._id } : "skip"
  )
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const midnight = (Math.floor(now / DAY) + 1) * DAY
    const timer = setTimeout(() => setNow(Date.now()), midnight - Date.now())
    return () => clearTimeout(timer)
  }, [now])

  if (views === null) return null

  const reports = views
    ? [{ widget, total: views.total, ...viewReport(now, range, views.days) }]
    : []
  if (peer && comparison) {
    reports.push({
      widget: peer,
      total: comparison.total,
      ...viewReport(now, range, comparison.days),
    })
  }
  const peak = Math.max(
    1,
    ...reports.flatMap((report) => report.days.map((d) => d.count ?? 0))
  )
  const busy =
    views === undefined || (peer !== undefined && comparison === undefined)

  return (
    <section
      aria-label="Widget views"
      aria-busy={busy}
      className="@container flex flex-col gap-4 rounded-md border border-border bg-card px-5 py-4 tabular-nums"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-headline-md">Embed views</h2>
        <div className="flex min-w-0 flex-wrap gap-2">
          <Select
            value={String(range)}
            onValueChange={(value) =>
              setRange(VIEW_RANGES.find((days) => String(days) === value) ?? 7)
            }
          >
            <SelectTrigger
              aria-label="View period"
              className="pointer-coarse:min-h-11"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {VIEW_RANGES.map((days) => (
                  <SelectItem
                    key={days}
                    value={String(days)}
                    className="pointer-coarse:min-h-11"
                  >
                    Last {days} days
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          {others.length > 0 && (
            <Select value={peer?._id ?? "none"} onValueChange={setCompareId}>
              <SelectTrigger
                aria-label="Compare with another widget"
                className="max-w-full min-w-0 pointer-coarse:min-h-11"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent
                position="popper"
                align="end"
                className="max-w-[calc(100vw-3rem)]"
              >
                <SelectGroup>
                  <SelectItem value="none" className="pointer-coarse:min-h-11">
                    {peer ? "Stop comparing" : "Compare widgets"}
                  </SelectItem>
                  {others.map((item) => (
                    <SelectItem
                      key={item._id}
                      value={item._id}
                      className="pointer-coarse:min-h-11"
                    >
                      <span className="truncate">vs. {item.name}</span>
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          )}
        </div>
      </div>
      {busy && <p className="text-sm text-muted-foreground">Loading views…</p>}
      {reports.map((report) => (
        <div
          key={report.widget._id}
          className="grid items-center gap-4 border-t border-border pt-4 @2xl:grid-cols-[17rem_minmax(0,1fr)]"
        >
          <div className="flex min-w-0 flex-col gap-1">
            <h3 className="text-sm font-medium [overflow-wrap:anywhere]">
              {report.widget.name}
            </h3>
            <p className="text-headline-md">
              {report.covered > 0 && (
                <>
                  {formatNumber(report.current)}{" "}
                  {report.current === 1 ? "view" : "views"}{" "}
                </>
              )}
              <span className="text-sm text-muted-foreground">
                {report.covered > 0 && "· "}
                {formatNumber(report.total)} lifetime{" "}
                {report.total === 1 ? "view" : "views"}
              </span>
            </p>
            {report.total > 0 && (
              <p className="text-compact text-muted-foreground">
                {comparisonLabel(report)}
              </p>
            )}
          </div>
          {report.covered === 0 ? (
            <p className="text-sm text-muted-foreground">
              {report.total === 0
                ? "No views yet. Views start when someone sees this widget embedded on a site. Previews don’t count."
                : "Daily counts are unavailable for this period."}
            </p>
          ) : (
            <Trend report={report} peak={peak} />
          )}
        </div>
      ))}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-compact text-muted-foreground">
          Approximate views include repeat visits. Dates are in UTC and include
          today so far.
        </p>
        {reports.some((report) => report.total > 0) && (
          <DailyCounts reports={reports} />
        )}
      </div>
    </section>
  )
}

function Trend({ report, peak }: { report: WidgetReport; peak: number }) {
  const { days, covered, widget } = report
  const week = days.length === 7
  const barWidth = week ? 5 : 8
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <span className="text-compact text-muted-foreground">
          {covered < days.length
            ? `History starts ${date.format(days[days.length - covered].day)} · ${covered} of ${days.length} days`
            : report.current === 0
              ? "No views this period"
              : `Daily views · scale 0–${formatNumber(peak)}`}
        </span>
        <Button
          variant="ghost-muted"
          size="sm"
          className="pointer-coarse:min-h-11"
          asChild
        >
          <a
            aria-label={`Download daily views for ${widget.name} as CSV`}
            download={`views-${widget._id}-${days.length}d.csv`}
            href={`data:text/csv;charset=utf-8,${encodeURIComponent(dailyViewsCsv(days))}`}
          >
            <DownloadIcon data-icon="inline-start" />
            CSV
          </a>
        </Button>
      </div>
      <svg
        aria-hidden="true"
        className="h-16 w-full fill-foreground"
        viewBox={`0 0 ${days.length * 10} 100`}
        preserveAspectRatio="none"
      >
        {days.map(({ day, count }, index) => {
          if (count === null) return null
          const height = Math.max(2, (count * 100) / peak)
          return (
            <rect
              key={day}
              x={index * 10 + (10 - barWidth) / 2}
              y={100 - height}
              width={barWidth}
              height={height}
              className={count === 0 ? "fill-muted-foreground" : undefined}
            >
              <title>{`${date.format(day)} · ${formatNumber(count)}`}</title>
            </rect>
          )
        })}
      </svg>
      {week && (
        <dl className="hidden grid-cols-7 text-center @2xl:grid">
          {days.map(({ day, count }) => (
            <div key={day}>
              <dt className="font-mono text-label text-muted-foreground">
                {date.format(day)}
              </dt>
              <dd className="text-sm">
                {count === null ? "—" : formatNumber(count)}
              </dd>
            </div>
          ))}
        </dl>
      )}
      <div
        className={cn(
          "flex justify-between font-mono text-label text-muted-foreground",
          week && "@2xl:hidden"
        )}
      >
        <span>{date.format(days[0].day)}</span>
        <span>{date.format(days[days.length - 1].day)}</span>
      </div>
    </div>
  )
}

function DailyCounts({ reports }: { reports: WidgetReport[] }) {
  return (
    <Collapsible className="contents">
      <CollapsibleTrigger asChild>
        <Button
          variant="ghost-muted"
          size="sm"
          className="group pointer-coarse:min-h-11"
        >
          Daily counts
          <ChevronDownIcon
            data-icon="inline-end"
            className="group-data-[state=open]:rotate-180"
          />
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent
        className="max-h-72 w-full overflow-auto"
        tabIndex={0}
      >
        <Table aria-label="Daily views in UTC">
          <TableHeader>
            <TableRow>
              <TableHead>Date (UTC)</TableHead>
              {reports.map((report) => (
                <TableHead key={report.widget._id}>
                  <span
                    className="block max-w-44 truncate"
                    title={report.widget.name}
                  >
                    {report.widget.name}
                  </span>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {reports[0].days.map(({ day }, index) => (
              <TableRow key={day}>
                <TableCell>{date.format(day)}</TableCell>
                {reports.map((report) => {
                  const { count } = report.days[index]
                  return (
                    <TableCell key={report.widget._id}>
                      {count === null ? "Unavailable" : formatNumber(count)}
                    </TableCell>
                  )
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CollapsibleContent>
    </Collapsible>
  )
}
