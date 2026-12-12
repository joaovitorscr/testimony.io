import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { expect, test } from "vitest"

import { CollectionSurface } from "./collection-brand"

function render(accentColor?: string, preview = false) {
  return renderToStaticMarkup(
    createElement(CollectionSurface, { accentColor, preview }, "Preview")
  )
}

test("unbranded forms use the theme and invalid drafts cannot set CSS", () => {
  expect(render()).not.toContain("--collection")
  expect(render("red;display:none")).toBe(render())
})

test.each([
  ["#ffffff", "#000"],
  ["#000000", "#fff"],
  ["#757575", "#fff"],
  ["#767676", "#000"],
  ["#00ff00", "#000"],
  ["#0000ff", "#fff"],
])("preview and form use the higher contrast text on %s", (color, text) => {
  for (const preview of [false, true]) {
    const html = render(color, preview)
    expect(html).toContain("--collection-accent:" + color)
    expect(html).toContain("--collection-text:" + text)
  }
})
