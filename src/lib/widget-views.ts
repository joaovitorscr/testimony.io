import type { viewReport } from "@convex/lib/analytics"

import { formatNumber } from "./format"

export type ViewReport = ReturnType<typeof viewReport>

const percent = new Intl.NumberFormat(undefined, {
  style: "percent",
  maximumFractionDigits: 1,
  signDisplay: "exceptZero",
})

export function comparisonLabel({
  days,
  previous,
  change,
  current,
}: ViewReport) {
  if (previous === null) return "Not enough history to compare"
  const period = `previous ${days.length} days`
  if (change === null) {
    return current === 0
      ? "No views in either period"
      : `Up from 0 in the ${period}`
  }
  return `${percent.format(change)} vs. ${formatNumber(previous)} in the ${period}`
}

export function dailyViewsCsv(days: ViewReport["days"]) {
  const rows = days.map(
    ({ day, count }) =>
      `${new Date(day).toISOString().slice(0, 10)},${count ?? ""}`
  )
  return ["date_utc,views", ...rows, ""].join("\r\n")
}
