import type { Id } from "@convex/_generated/dataModel"
import { expect, test, vi } from "vitest"

import { updateCachedWidget } from "./widget-cache"

vi.mock("@convex/_generated/api", () => ({
  api: { widgets: { list: "widgets:list" } },
}))

test("a delayed save updates only the original widget and preserves intervening edits", () => {
  const projectId = "project" as Id<"projects">
  const widgetId = "first" as Id<"widgets">
  const first = { _id: widgetId, name: "Renamed", tagFilter: "home" }
  const selected = { _id: "second", name: "Pricing", theme: "dark" }
  const store = {
    getQuery: vi.fn().mockReturnValue([first, selected]),
    getAllQueries: vi.fn(),
    setQuery: vi.fn(),
  }
  const settings = {
    layout: "list",
    order: "oldest",
    theme: "light",
    accentColor: "#123456",
    showAvatar: true,
    showRating: false,
  } as const
  updateCachedWidget(store, projectId, widgetId, settings)
  expect(store.setQuery).toHaveBeenCalledWith("widgets:list", { projectId }, [
    { ...first, ...settings },
    selected,
  ])

  store.getQuery.mockReturnValue([selected])
  updateCachedWidget(store, projectId, widgetId, { tagFilter: "late" })
  expect(store.setQuery).toHaveBeenLastCalledWith(
    "widgets:list",
    { projectId },
    [selected]
  )
})
