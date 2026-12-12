export interface RatingSummary {
  average: number
  count: number
}

export function computeRating(
  approved: { rating?: number }[]
): RatingSummary | null {
  let sum = 0
  let count = 0
  for (const item of approved) {
    if (item.rating !== undefined) {
      sum += item.rating
      count += 1
    }
  }
  if (count === 0) {
    return null
  }
  return { average: Math.round((sum / count) * 10) / 10, count }
}
