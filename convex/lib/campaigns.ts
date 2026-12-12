import { z } from "zod"

export const MAX_RECIPIENTS = 50
const MAX_LIST_LENGTH = 15000

const address = z.email().max(254)

export function recipientList(input: string) {
  const unique = new Set<string>()
  let duplicates = 0
  let error = ""
  if (input.length > MAX_LIST_LENGTH) {
    error = "The list is too long. Paste a smaller batch."
  } else {
    for (const entry of input.split(/[\s,;]+/)) {
      if (!entry) continue
      const email = entry.toLowerCase()
      if (!address.safeParse(email).success || email.indexOf("@") > 64) {
        error = `Check address ${unique.size + duplicates + 1}. Use a plain email address without a name.`
        break
      }
      if (unique.has(email)) duplicates++
      unique.add(email)
      if (unique.size > MAX_RECIPIENTS) {
        error = `Use up to ${MAX_RECIPIENTS} recipients per campaign.`
        break
      }
    }
  }
  if (!unique.size && !error) error = "Enter at least one email address."
  return { emails: [...unique], duplicates, error }
}

export function invitation(name: string, link: string, unsubscribe: string) {
  const project = name.replace(/\s+/g, " ")
  return {
    subject: `How was your experience with ${project}?`,
    text: [
      `The team at ${project} would love to hear from you. Would you share a short testimonial?`,
      link,
      `Unsubscribe from ${project} testimonial requests\n${unsubscribe}`,
    ].join("\n\n"),
  }
}
