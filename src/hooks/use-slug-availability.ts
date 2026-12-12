import { api } from "@convex/_generated/api"
import { normalizeSlug } from "@convex/lib/slug"
import { useQuery } from "convex/react"
import { useDebounce } from "use-debounce"

export type SlugStatus = "idle" | "invalid" | "checking" | "available" | "taken"

/**
 * The slug derived from a project name and whether it is free. The Convex
 * query re-runs as the debounced name changes, so callers only render.
 */
export function useSlugAvailability(name: string) {
  const [debouncedName] = useDebounce(name, 400)
  const slug = normalizeSlug(name)
  const ready = slug.length >= 3 && slug === normalizeSlug(debouncedName)
  const available = useQuery(
    api.projects.isSlugAvailable,
    ready ? { slug } : "skip"
  )

  const status = ((): SlugStatus => {
    if (slug.length < 3) {
      return name.trim().length >= 3 ? "invalid" : "idle"
    }
    if (!ready || available === undefined) {
      return "checking"
    }
    return available ? "available" : "taken"
  })()

  return { slug, status }
}
