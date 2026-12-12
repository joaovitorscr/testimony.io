import { DAY, viewReport } from "@convex/lib/analytics"
import { expect, test } from "vitest"

import { comparisonLabel, dailyViewsCsv } from "./widget-views"

const today = Date.UTC(2027, 0, 2)

test("downloads the selected UTC dates in order with blanks for unknown counts", () => {
  const history = [
    { day: today - 2 * DAY, count: 3 },
    { day: today, count: 1 },
  ]
  expect(dailyViewsCsv(viewReport(today, 7, history).days)).toBe(
    [
      "date_utc,views",
      "2026-12-27,",
      "2026-12-28,",
      "2026-12-29,",
      "2026-12-30,",
      "2026-12-31,3",
      "2027-01-01,0",
      "2027-01-02,1",
      "",
    ].join("\r\n")
  )
  expect(
    dailyViewsCsv(viewReport(today, 90, history).days)
      .trim()
      .split("\r\n")
  ).toHaveLength(91)
})

test("distinguishes missing history, a zero baseline and a real change", () => {
  const compare = (current: number, previous: number) =>
    comparisonLabel(
      viewReport(today, 7, [
        { day: today - 13 * DAY, count: previous },
        { day: today, count: current },
      ])
    )
  expect(comparisonLabel(viewReport(today, 7, []))).toContain(
    "Not enough history"
  )
  expect(compare(1, 0)).toContain("Up from 0")
  expect(compare(0, 0)).toContain("No views")
  expect(compare(1, 4)).toContain("-75%")
  expect(compare(5, 4)).toContain("+25%")
})
