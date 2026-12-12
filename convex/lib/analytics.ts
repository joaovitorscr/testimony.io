export const DAY = 86_400_000
export const VIEW_RANGES = [7, 30, 90] as const
const RETENTION = 2 * Math.max(...VIEW_RANGES)

type ViewDay = { day: number; count: number }

/** The old counter padded its first week with zeros before counting began. */
export function coveredDays({
  days,
  total,
}: {
  days: ViewDay[]
  total: number
}) {
  if (
    days[0]?.count !== 0 ||
    days.reduce((sum, entry) => sum + entry.count, 0) < total
  ) {
    return days
  }
  const first = days.findIndex(({ count }) => count > 0)
  return first < 0 ? [] : days.slice(first)
}

/** Keep the first covered day even if it has no views. Later gaps mean zero. */
export function incrementViews(now: number, days: ViewDay[]) {
  const today = Math.floor(now / DAY) * DAY
  const last = days.at(-1)
  if (last?.day === today) {
    return [...days.slice(0, -1), { day: today, count: last.count + 1 }]
  }

  const start = today - (RETENTION - 1) * DAY
  const retained = days.filter(({ day }) => day >= start)
  if (days[0]?.day < start && retained[0]?.day !== start) {
    retained.unshift({ day: start, count: 0 })
  }
  retained.push({ day: today, count: 1 })
  return retained
}

/** Compare adjacent UTC periods only when the full history is available. */
export function viewReport(
  now: number,
  range: (typeof VIEW_RANGES)[number],
  history: ViewDay[]
) {
  const today = Math.floor(now / DAY) * DAY
  const start = today - (range - 1) * DAY
  const since = history[0]?.day ?? Infinity
  const counts = new Map(history.map(({ day, count }) => [day, count]))
  const days = Array.from({ length: range }, (_, index) => {
    const day = start + index * DAY
    return { day, count: day >= since ? (counts.get(day) ?? 0) : null }
  })
  const covered = days.filter(({ count }) => count !== null).length
  const current = days.reduce((sum, { count }) => sum + (count ?? 0), 0)
  const previousStart = start - range * DAY
  const previous =
    since <= previousStart
      ? history.reduce(
          (sum, { day, count }) =>
            day >= previousStart && day < start ? sum + count : sum,
          0
        )
      : null
  const change = previous ? (current - previous) / previous : null
  return { days, covered, current, previous, change }
}
