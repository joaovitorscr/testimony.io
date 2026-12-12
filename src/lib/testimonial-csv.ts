import {
  importRowError,
  MAX_IMPORT_ROWS,
  type Submission,
} from "../../convex/lib/collect"

export const CSV_HEADER = "quote,name,title,company,rating"
export const MAX_CSV_BYTES = 2 * 1024 * 1024

/** Escape spreadsheet formulas and literal escape prefixes reversibly. */
const unsafePrefix = /^[\t\r\n']|^[\s\p{Cc}\p{Cf}]*[=+@＝＋－＠-]/u

function cell(value = "") {
  const prefix = unsafePrefix.test(value) ? "'" : ""
  return `"${prefix}${value.replaceAll('"', '""')}"`
}

function readCell(value: string) {
  const trimmed = value.trim()
  return trimmed.startsWith("'") && unsafePrefix.test(trimmed.slice(1))
    ? trimmed.slice(1).trim()
    : trimmed
}

export function csvRows(rows: Submission[]) {
  return rows
    .map(
      ({ text, customerName, customerTitle, customerCompany, rating }) =>
        [
          cell(text),
          cell(customerName),
          cell(customerTitle),
          cell(customerCompany),
          rating ?? "",
        ].join(",") + "\r\n"
    )
    .join("")
}

export async function readCsv(file: Blob) {
  if (file.size > MAX_CSV_BYTES) {
    throw new Error("Split your file into CSVs of 2 MiB or less.")
  }
  const bytes = await file.arrayBuffer()
  let source: string
  try {
    source = new TextDecoder("utf-8", { fatal: true }).decode(bytes)
  } catch {
    throw new Error("Save your CSV as UTF-8 and choose it again.")
  }
  const { parse, CsvError } = await import("csv-parse/browser/esm/sync")
  let records: string[][]
  try {
    records = parse(source, {
      record_delimiter: ["\r\n", "\n", "\r"],
      relax_column_count: true,
      to: MAX_IMPORT_ROWS + 2,
    })
  } catch (error) {
    if (!(error instanceof CsvError)) throw error
    throw new Error(
      `Row ${Number(error.records) + 1}: Check the double quotes. Use two double quotes inside a quoted field.`,
      { cause: error }
    )
  }

  const [header, ...data] = records
  if (
    header?.length !== 5 ||
    header.map((value) => value.trim()).join(",") !== CSV_HEADER
  ) {
    throw new Error(`Row 1: Use this header in order: ${CSV_HEADER}`)
  }
  if (!data.length) {
    throw new Error("Add at least one testimonial below the header.")
  }
  if (data.length > MAX_IMPORT_ROWS) {
    throw new Error(
      `Split your file into CSVs with up to ${MAX_IMPORT_ROWS} testimonials each.`
    )
  }
  return data.map((record, index) => {
    const row = `Row ${index + 2}`
    if (record.length !== 5) {
      throw new Error(
        `${row}: Expected 5 columns. Keep empty fields and put quotes around values with commas or line breaks.`
      )
    }
    const [text, customerName, title, company, rating] = record.map(readCell)
    if (rating && !/^[1-5]$/.test(rating)) {
      throw new Error(`${row}: Enter a rating from 1 to 5 or leave it blank.`)
    }
    const submission = {
      text,
      customerName,
      customerTitle: title || undefined,
      customerCompany: company || undefined,
      rating: rating ? Number(rating) : undefined,
    }
    const error = importRowError(submission)
    if (error) throw new Error(`${row}: ${error}`)
    return submission
  })
}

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
