import type { Submission } from "../../convex/lib/collect"
import { CSV_HEADER, csvRows } from "../../convex/lib/csv"

export {
  CSV_HEADER,
  MAX_CSV_BYTES,
  csvRows,
  readCsv,
} from "../../convex/lib/csv"

export async function downloadCsv(
  slug: string,
  fetchPage: (
    cursor: string | null
  ) => Promise<{ rows: Submission[]; next: string | null }>
) {
  const parts = [`\uFEFF${CSV_HEADER}\r\n`]
  let cursor: string | null = null
  do {
    const page = await fetchPage(cursor)
    parts.push(csvRows(page.rows))
    cursor = page.next
  } while (cursor !== null)

  const link = document.createElement("a")
  link.href = URL.createObjectURL(
    new Blob(parts, { type: "text/csv;charset=utf-8" })
  )
  link.download = `${slug}-testimonials.csv`
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
