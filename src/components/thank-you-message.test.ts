import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { expect, test } from "vitest"

import { ThankYouMessage } from "./thank-you-message"

const visitor = { projectName: "Acme", firstName: "Ada" }

test("the default confirmation stays personal and has no link", () => {
  const html = renderToStaticMarkup(
    createElement(ThankYouMessage, { ...visitor, settings: null })
  )
  expect(html).toContain("Thank you, Ada.")
  expect(html).toContain(
    "Acme will read it before it appears anywhere. You can close this page."
  )
  expect(html).not.toContain("href=")
})

test("a custom confirmation keeps review status and opens its link outside the form", () => {
  const html = renderToStaticMarkup(
    createElement(ThankYouMessage, {
      ...visitor,
      settings: {
        heading: "Thanks for sharing!",
        message: "We <3 your feedback.",
        link: { label: "Visit Acme", url: "https://example.com" },
      },
    })
  )
  expect(html).toContain("Thanks for sharing!")
  expect(html).toContain("We &lt;3 your feedback.")
  expect(html).toContain("Acme will read it before it appears anywhere.")
  expect(html).toContain("Visit Acme")
  expect(html).toContain('href="https://example.com"')
  expect(html).toContain('target="_blank"')
  expect(html).toContain('rel="noopener noreferrer"')
})
