import { expect, test } from "vitest"

import { DAY, incrementViews, viewReport } from "./analytics"

const today = Date.UTC(2028, 2, 1)
const daysAgo = (days: number) => today - days * DAY

test.each([7, 30, 90] as const)(
  "compares adjacent %i-day windows through today UTC",
  (range) => {
    const report = viewReport(today + DAY - 1, range, [
      { day: daysAgo(range * 2), count: 100 },
      { day: daysAgo(range * 2 - 1), count: 2 },
      { day: daysAgo(range), count: 6 },
      { day: daysAgo(range - 1), count: 3 },
      { day: today, count: 7 },
    ])
    expect(report.days).toHaveLength(range)
    expect(report.days.at(-2)).toEqual({ day: Date.UTC(2028, 1, 29), count: 0 })
    expect(report).toMatchObject({
      current: 10,
      previous: 8,
      change: 0.25,
      covered: range,
    })
  }
)

test.each([
  [0, 0, null],
  [4, 0, null],
  [0, 4, -1],
  [2, 4, -0.5],
  [4, 4, 0],
  [10, 3, 7 / 3],
])("compares %i views with %i earlier views", (current, previous, change) => {
  expect(
    viewReport(today, 7, [
      { day: daysAgo(13), count: previous },
      { day: today, count: current },
    ])
  ).toMatchObject({ current, previous, change })
})

test("only fills gaps after counting starts and requires both full windows", () => {
  const days = [
    { day: daysAgo(12), count: 2 },
    { day: today, count: 3 },
  ]
  expect(viewReport(today, 7, days)).toMatchObject({
    current: 3,
    previous: null,
    change: null,
    covered: 7,
  })
  const longer = viewReport(today, 30, days)
  expect(longer).toMatchObject({
    current: 5,
    previous: null,
    change: null,
    covered: 13,
  })
  expect(longer.days.slice(-14, -11).map((d) => d.count)).toEqual([null, 2, 0])
  expect(viewReport(today, 90, []).days.every((d) => d.count === null)).toBe(
    true
  )
})

test("bounds history across busy and quiet stretches without losing known zeros", () => {
  let days = incrementViews(daysAgo(200), [])
  for (let i = 199; i >= 0; i--) days = incrementViews(daysAgo(i), days)
  expect(days).toHaveLength(180)
  expect(viewReport(today, 90, days)).toMatchObject({
    current: 90,
    previous: 90,
  })
  const later = today + 300 * DAY
  const sparse = incrementViews(later, days)
  expect(sparse).toHaveLength(2)
  expect(viewReport(later, 90, sparse)).toMatchObject({
    current: 1,
    previous: 0,
  })
})
