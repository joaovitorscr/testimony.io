import type { ObjectType } from "convex/values"

import type { submissionFields } from "../schema"

export const HEX_COLOR = /^#[\da-f]{6}$/iu
export const LOGO_SIZE = 320

/** Field lengths the collection form accepts, after trimming. */
export const COLLECT_LIMITS = {
  name: { max: 100 },
  detail: { max: 100 },
  text: { min: 10, max: 5000 },
  prompt: { max: 200 },
  guidedQuestions: { count: 3, max: 100 },
  source: { max: 500 },
} as const

/** The question on the collection page when the project sets none. */
export const DEFAULT_PROMPT = "What has your experience been like?"

export const DEFAULT_GUIDED_QUESTIONS = [
  "What problem were you trying to solve?",
  "What changed in the way you work?",
  "What’s one result you can share, like time saved?",
]

export function guidedQuestionsError(questions: string[]) {
  const { count, max } = COLLECT_LIMITS.guidedQuestions
  if (questions.length === 0 || questions.length > count) {
    return `Enter 1 to ${count} questions, one per line.`
  }
  const seen = new Set<string>()
  for (const [index, question] of questions.entries()) {
    const trimmed = question.trim()
    if (!trimmed) {
      return questions.length === 1
        ? "Enter at least one question or turn off guided questions."
        : `Enter a question on line ${index + 1} or remove the blank line.`
    }
    if (trimmed.length > max || /[\r\n]/u.test(trimmed)) {
      return `Keep question ${index + 1} on one line with at most ${max} characters.`
    }
    if (seen.has(trimmed)) {
      return `Question ${index + 1} repeats an earlier question.`
    }
    seen.add(trimmed)
  }
}

export const MAX_IMPORT_ROWS = 250

export type Submission = ObjectType<typeof submissionFields>

export function submissionError({ customerName, text, rating }: Submission) {
  const { name, text: limits } = COLLECT_LIMITS
  const nameLength = customerName.trim().length
  if (!nameLength || nameLength > name.max) {
    return `Enter a name of 1 to ${name.max} characters`
  }
  const length = text.trim().length
  if (length < limits.min || length > limits.max) {
    return `Testimonial must be between ${limits.min} and ${limits.max} characters`
  }
  if (
    rating !== undefined &&
    (!Number.isInteger(rating) || rating < 1 || rating > 5)
  ) {
    return "Rating must be a whole number between 1 and 5"
  }
}

export function importRowError(row: Submission) {
  const { max } = COLLECT_LIMITS.detail
  if ((row.customerTitle?.trim().length ?? 0) > max) {
    return `Title must be at most ${max} characters`
  }
  if ((row.customerCompany?.trim().length ?? 0) > max) {
    return `Company must be at most ${max} characters`
  }
  return submissionError(row)
}
