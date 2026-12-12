import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, test } from "vitest"

import { TestimonialWidget } from "./testimonial-widget"
import type { WidgetProps, WidgetSettings, WidgetTestimonial } from "./types"

function quote(name: string, rating?: number): WidgetTestimonial {
  return {
    _id: name,
    text: `A quote from ${name}`,
    customerName: name,
    customerTitle: undefined,
    customerCompany: undefined,
    rating,
    avatarUrl: null,
  }
}

const quotes = [quote("Pinned", 4), quote("Unrated"), quote("Newest", 5)]

function render(
  layout: WidgetSettings["layout"],
  testimonials = quotes,
  settings: Partial<WidgetProps["settings"]> = {}
) {
  return renderToStaticMarkup(
    createElement(TestimonialWidget, {
      testimonials,
      settings: {
        layout,
        theme: "auto",
        accentColor: "#123456",
        showRating: true,
        showAvatar: true,
        order: "newest",
        ...settings,
      },
    })
  )
}

describe("widget layouts", () => {
  test.each(["grid", "list", "masonry"] as const)(
    "%s preserves the selected order and settings",
    (layout) => {
      const html = render(layout)
      expect(html).toContain(`data-layout="${layout}"`)
      expect(html).toContain('data-theme="auto"')
      expect(html).toContain("--tm-accent:#123456")
      expect(html).toMatch(/from Pinned.*from Unrated.*from Newest/u)
      expect(html.match(/tm-stars/gu)).toHaveLength(2)
    }
  )

  test("hosted walls load avatars directly without the app image optimizer", () => {
    const avatarUrl = "https://fixture.convex.cloud/api/storage/avatar"
    const html = render("grid", [{ ...quote("Grace"), avatarUrl }], {
      directAvatars: true,
    })
    expect(html).toContain(`src="${avatarUrl}"`)
    expect(html).not.toContain("/_next/image")
  })

  test("single shows only the first match and respects visibility", () => {
    const html = render("single", quotes, {
      showAvatar: false,
      showRating: false,
    })
    expect(html).toContain("from Pinned")
    expect(html).not.toMatch(/Unrated|Newest|tm-avatar|tm-stars|button/u)
  })

  test("carousel exposes one slide and named controls only when needed", () => {
    const html = render("carousel")
    expect(html).toContain("from Pinned")
    expect(html).not.toMatch(/Unrated|Newest/u)
    expect(html).toContain('aria-label="Previous testimonial"')
    expect(html).toContain('aria-label="Next testimonial"')
    expect(html).toContain('aria-live="polite"')
    expect(html).toContain("1 of 3")
    const one = render("carousel", [quote("Only")])
    expect(one).toContain("from Only")
    expect(one).not.toContain("<button")
  })

  test("badge averages only rated matches, including those beyond the first two", () => {
    const html = render("badge")
    expect(html).toContain("4.5")
    expect(html).toContain("2 ratings")
    expect(html).not.toMatch(/figure|Pinned|Unrated|Newest/u)
    expect(render("badge", [quote("One", 3)])).toContain("1 rating<")
  })

  test("badge falls back to the selection size when ratings are absent or hidden", () => {
    const unrated = render("badge", [quote("Unrated")])
    expect(unrated).toContain("1 testimonial<")
    expect(unrated).not.toMatch(/tm-stars|NaN|rating/iu)
    const hidden = render("badge", quotes, { showRating: false })
    expect(hidden).toContain("3 testimonials")
    expect(hidden).not.toMatch(/tm-stars|4\.5|rating/iu)
  })

  test.each(["single", "carousel", "masonry", "badge"] as const)(
    "%s renders nothing for an empty selection",
    (layout) => {
      expect(render(layout, [])).toBe("")
    }
  )
})

test("approved video cards retain the quote and offer native playback on demand", () => {
  const card = {
    ...quote("Ada"),
    videoUrl: "https://test.convex.site/video?id=abc",
  }
  for (const layout of [
    "grid",
    "masonry",
    "list",
    "carousel",
    "single",
  ] as const) {
    const html = render(layout, [card, ...quotes])
    expect(html).toContain('aria-label="Video testimonial from Ada"')
    expect(html).toContain('preload="none"')
    expect(html).toContain("controls")
    expect(html).toContain(card.videoUrl)
    expect(html).toContain("A quote from Ada")
    expect(html).not.toMatch(/autoplay/iu)
  }
  expect(render("grid")).not.toContain("<video")
})
