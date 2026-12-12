export const THANK_YOU_LIMITS = {
  heading: 100,
  message: 500,
  label: 50,
  url: 2048,
}

function isHttpsLink(url: string) {
  if (!/^https:\/\/[^/]/iu.test(url) || /[\\\s\p{Cc}]/u.test(url)) return false
  try {
    const parsed = new URL(url)
    return parsed.protocol === "https:" && !parsed.username && !parsed.password
  } catch {
    return false
  }
}

/** The preview and the mutation share trimming, link validation and reset. */
export function thankYouSettings(draft: {
  heading: string
  message: string
  label: string
  url: string
}) {
  const heading = draft.heading.trim()
  const message = draft.message.trim()
  const label = draft.label.trim()
  const url = draft.url.trim()
  const limits = THANK_YOU_LIMITS
  let error
  if (heading.length > limits.heading || message.length > limits.message) {
    error = "The heading or message is too long."
  } else if (label.length > limits.label || url.length > limits.url) {
    error = "The link label or URL is too long."
  } else if (Boolean(label) !== Boolean(url)) {
    error = "Enter both a link label and a URL, or leave both blank."
  } else if (url && !isHttpsLink(url)) {
    error = "Enter an HTTPS URL without a username or password."
  }
  const link = label && url && !error ? { label, url } : undefined
  const settings =
    heading || message || link
      ? { heading: heading || undefined, message: message || undefined, link }
      : undefined
  return { settings, error }
}
