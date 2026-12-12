import { expect, test } from "vitest"

import { MAX_IMPORT_ROWS } from "../../convex/lib/collect"
import { CSV_HEADER, MAX_CSV_BYTES, csvRows, readCsv } from "./testimonial-csv"

test("UTF-8 with BOM, quotes, commas, multiline fields and blank optional values round-trip", async () => {
  const rows = [
    {
      text: 'She said, "¡Qué bien!"\r\nWe shipped.\n🚀',
      customerName: "Renée, 李",
      customerTitle: "Director",
      customerCompany: 'The "Example" Co.',
      rating: 5,
    },
    { text: "The simplest setup.", customerName: "O'Neill" },
  ]
  const csv = csvRows(rows)
  expect(csv).toContain('"She said, ""¡Qué bien!""')
  expect(csv).toContain('"Renée, 李","Director","The ""Example"" Co.",5\r\n')
  await expect(
    readCsv(new Blob(["\uFEFF", CSV_HEADER, "\r\n", csv]))
  ).resolves.toEqual(rows)
})

test("spreadsheet prefixes are escaped in every text field without losing literal apostrophes", async () => {
  for (const prefix of ["=", "+", "-", "@", "＝", "\u200b=", "'", "'=", "''"]) {
    const value = prefix + "Testimonial"
    const row = {
      text: value,
      customerName: value,
      customerTitle: value,
      customerCompany: value,
    }
    const encoded = csvRows([row])
    expect(encoded).toBe(`${Array(4).fill(`"'${value}"`).join(",")},\r\n`)
    await expect(
      readCsv(new Blob([CSV_HEADER, "\n", encoded]))
    ).resolves.toEqual([row])
  }
  for (const prefix of ["\t", "\r", "\n", "  +", " \t@"]) {
    expect(csvRows([{ text: prefix + "test", customerName: "A" }])).toContain(
      `"'${prefix}test"`
    )
  }
})

test.each([
  ["Missing field,Ada,,", "Row 3: Expected 5 columns"],
  ['"Unclosed quote,Ada,,,', "Row 3: Check the double quotes"],
  ['Invalid "quote,Ada,,,', "Row 3: Check the double quotes"],
  ["Too short,Ada,,,", "Row 3: Testimonial"],
  ["A lovely tool.,  ,,,", "Row 3: Enter a name"],
  ["A lovely tool.,Ada,,,4.5", "Row 3: Enter a rating"],
  ["A lovely tool.,Ada,,,6", "Row 3: Enter a rating"],
  ["A lovely tool.,Ada,,,0x5", "Row 3: Enter a rating"],
  [`A lovely tool.,Ada,${"a".repeat(101)},,`, "Row 3: Title"],
  [`A lovely tool.,Ada,,${"a".repeat(101)},`, "Row 3: Company"],
])(
  "rejects an invalid record after a multiline quote (%s)",
  async (line, message) => {
    const csv = new Blob([CSV_HEADER, '\n"A lovely\ntool.",Sam,,,5\n', line])
    await expect(readCsv(csv)).rejects.toThrow(message)
  }
)

test("rejects missing data, unexpected headers, invalid UTF-8 and oversized files", async () => {
  await expect(readCsv(new Blob([CSV_HEADER]))).rejects.toThrow("at least one")
  await expect(
    readCsv(new Blob(["quote,name,title,company,status"]))
  ).rejects.toThrow("Row 1")
  await expect(readCsv(new Blob([new Uint8Array([0xff])]))).rejects.toThrow(
    "UTF-8"
  )
  await expect(
    readCsv(new Blob([new Uint8Array(MAX_CSV_BYTES + 1)]))
  ).rejects.toThrow("2 MiB")
  await expect(
    readCsv(
      new Blob([
        CSV_HEADER,
        "\nA lovely tool.,Ada,,,".repeat(MAX_IMPORT_ROWS + 1),
      ])
    )
  ).rejects.toThrow("Split")
})
