const GRAPHEME_SEGMENTER = new Intl.Segmenter(undefined, {
  granularity: "grapheme",
})

const NUMBER_FORMATTER = new Intl.NumberFormat()

const SAME_YEAR_DATE_FORMATTER = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
})

const OTHER_YEAR_DATE_FORMATTER = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  year: "numeric",
})

const NAME_SUFFIXES = new Set([
  "jr",
  "jr.",
  "sr",
  "sr.",
  "ii",
  "iii",
  "iv",
  "v",
  "phd",
  "md",
])

function firstGrapheme(word: string) {
  for (const { segment } of GRAPHEME_SEGMENTER.segment(word)) {
    return segment.toLocaleUpperCase()
  }
  return ""
}

/** Grapheme-safe initials from a display name, skipping trailing generational suffixes. */
export function getInitials(name: string, maxLength: 1 | 2 = 2) {
  const words = name.trim().split(/\s+/u).filter(Boolean)
  if (words.length === 0) {
    return "?"
  }

  while (
    words.length > 1 &&
    NAME_SUFFIXES.has(words.at(-1)?.toLowerCase() ?? "")
  ) {
    words.pop()
  }

  const first = firstGrapheme(words[0] ?? "")
  if (maxLength === 1 || words.length === 1) {
    return first || "?"
  }

  const last = firstGrapheme(words.at(-1) ?? "")
  return `${first}${last}` || "?"
}

/** Pad with figure spaces so the count keeps its width as digits change. */
export function formatCharacterCount(count: number, limit: number) {
  return `${String(count).padStart(String(limit).length, "\u2007")}/${limit}`
}

/** Locale-aware integer formatting. */
export function formatNumber(value: number) {
  return NUMBER_FORMATTER.format(value)
}

/** Formats a query-capped count (`100+` when at or above the cap). */
export function formatCappedCount(value: number, cap: number) {
  return value >= cap ? `${formatNumber(cap)}+` : formatNumber(value)
}

/** Locale-aware short date that includes the year for timestamps outside the current year. */
export function formatShortDate(timestamp: number, referenceYear?: number) {
  const date = new Date(timestamp)
  const currentYear = referenceYear ?? new Date().getFullYear()
  const formatter =
    date.getFullYear() === currentYear
      ? SAME_YEAR_DATE_FORMATTER
      : OTHER_YEAR_DATE_FORMATTER
  return formatter.format(date)
}
