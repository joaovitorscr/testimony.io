import type { Route } from "next"

/** Only return to a private project route after sign-in. */
export function projectReturnPath(path: string | null) {
  if (
    !path ||
    !/^\/projects\/[a-z0-9]+(?:-[a-z0-9]+)*(?:\/(?:testimonials|collect|display|settings|account))?(?:\?.*)?$/u.test(
      path
    )
  ) {
    return "/"
  }
  return path as Route
}
