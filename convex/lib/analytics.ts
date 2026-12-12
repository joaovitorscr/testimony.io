export const DAY = 86_400_000

/** Seven UTC calendar days ending today, including days without views. */
export function viewWeek(
  now: number,
  days: { day: number; count: number }[] = []
) {
  const today = Math.floor(now / DAY) * DAY
  return Array.from({ length: 7 }, (_, index) => {
    const day = today - (6 - index) * DAY
    return { day, count: days.find((entry) => entry.day === day)?.count ?? 0 }
  })
}
