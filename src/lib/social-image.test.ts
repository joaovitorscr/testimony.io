import { describe, expect, it } from "vitest"

import { formats, inkFor, wrapText } from "./social-image"

const fits = (line: string) => line.length <= 4

describe("social images", () => {
  it("offers the three export sizes", () => {
    expect(formats).toEqual([
      { name: "Square", width: 1080, height: 1080 },
      { name: "Portrait", width: 1080, height: 1350 },
      { name: "Landscape", width: 1200, height: 630 },
    ])
  })

  it("keeps the full quote and paragraph breaks", () => {
    expect(
      wrapText("A good day\r\n\nfor tea.", (line) => line.length <= 8, 4)
    ).toEqual(["A good", "day", "", "for tea."])
  })

  it("keeps emoji and accented characters together in unbroken words", () => {
    const text = "a👩🏽‍💻e\u0301b"
    const segmenter = new Intl.Segmenter()
    const measure = (line: string) => [...segmenter.segment(line)].length <= 2
    expect(wrapText(text, measure, 2)).toEqual(["a👩🏽‍💻", "e\u0301b"])
  })

  it("rejects overflow instead of returning a partial quote", () => {
    expect(wrapText("word word word", fits, 2)).toBeNull()
    expect(wrapText("abcdefghi", fits, 2)).toBeNull()
    expect(wrapText("a\nb\nc", fits, 2)).toBeNull()
    expect(wrapText("a", fits, 0)).toBeNull()
  })

  it("switches ink for light and dark backgrounds", () => {
    expect(inkFor("#c9cec8")).toBe("#26251e")
    expect(inkFor("#17374b")).toBe("#fff9f4")
  })
})
