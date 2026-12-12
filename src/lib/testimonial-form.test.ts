import { DEFAULT_GUIDED_QUESTIONS, DEFAULT_PROMPT } from "@convex/lib/collect"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { expect, test, vi } from "vitest"

import { TestimonialForm } from "@/app/(main)/(public)/c/[slug]/_components/testimonial-form"

vi.mock("convex/react", () => ({ useMutation: () => vi.fn() }))

function render(guidedQuestions?: string[]) {
  return renderToStaticMarkup(
    createElement(TestimonialForm, {
      slug: "acme",
      projectName: "Acme",
      prompt: DEFAULT_PROMPT,
      guidedQuestions,
    })
  )
}

test("optional questions describe the single answer alongside its error", () => {
  expect.hasAssertions()
  const html = render(DEFAULT_GUIDED_QUESTIONS)
  expect(html.match(/<textarea/gu)).toHaveLength(1)
  expect(html).toContain(DEFAULT_PROMPT)
  expect(html).toContain('id="guided-questions"')
  expect(html).toMatch(
    /<textarea[^>]*aria-describedby="guided-questions text-error"/u
  )
  for (const question of DEFAULT_GUIDED_QUESTIONS) {
    expect(html).toContain(question)
  }
  expect(render()).not.toContain("guided-questions")
})
