import { describe, expect, it } from "vitest"

import {
  formatCappedCount,
  formatCharacterCount,
  formatNumber,
  formatShortDate,
  getInitials,
} from "./format"

describe("getInitials", () => {
  it("handles emoji and ZWJ sequences without splitting surrogate pairs", () => {
    expect(getInitials("🦊 Fox", 1)).toBe("🦊")
    expect(getInitials("🦊 Fox", 2)).toBe("🦊F")
    expect(getInitials("👩🏽‍💻 Priya", 1)).toBe("👩🏽‍💻")
    expect(getInitials("👩🏽‍💻 Priya", 2)).toBe("👩🏽‍💻P")
  })

  it("skips generational suffixes when picking the last initial", () => {
    expect(getInitials("Christopher Alexander Montgomery III", 2)).toBe("CM")
    expect(getInitials("Robert Downey Jr.", 2)).toBe("RD")
    expect(getInitials("III", 2)).toBe("I")
  })

  it("trims whitespace, uppercases diacritics, and handles CJK and empty names", () => {
    expect(getInitials("  Sam   Lee ", 1)).toBe("S")
    expect(getInitials("  Sam   Lee ", 2)).toBe("SL")
    expect(getInitials("Ólafur Darri Ólafsson", 2)).toBe("ÓÓ")
    expect(getInitials("dana", 1)).toBe("D")
    expect(getInitials("王秀英", 2)).toBe("王")
    expect(getInitials("   ", 1)).toBe("?")
  })
})

describe("formatCharacterCount", () => {
  it("keeps the counter width stable at digit boundaries", () => {
    expect(formatCharacterCount(0, 200).trim()).toBe("0/200")
    expect(formatCharacterCount(99, 200)).toHaveLength(7)
    expect(formatCharacterCount(100, 200)).toBe("100/200")
    expect(formatCharacterCount(9, 5000)).toHaveLength(9)
  })
})

describe("formatCappedCount", () => {
  it("formats counts and appends + at the cap", () => {
    expect(formatCappedCount(0, 100)).toBe("0")
    expect(formatCappedCount(99, 100)).toBe("99")
    expect(formatCappedCount(100, 100)).toBe("100+")
    expect(formatNumber(1284)).toContain("284")
  })
})

describe("formatShortDate", () => {
  it("omits the year in the reference year and includes it for older timestamps", () => {
    const sameYear = formatShortDate(Date.UTC(2026, 10, 14, 12, 0), 2026)
    const olderYear = formatShortDate(Date.UTC(2023, 10, 14, 12, 0), 2026)

    expect(sameYear).not.toContain("2026")
    expect(olderYear).toContain("2023")
  })
})
