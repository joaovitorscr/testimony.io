import { api } from "@convex/_generated/api"
import type { Doc, Id } from "@convex/_generated/dataModel"
import type { OptimisticLocalStore } from "convex/browser"

import type { WidgetSettings } from "@/components/widgets/types"

export function updateCachedWidget(
  store: OptimisticLocalStore,
  projectId: Id<"projects">,
  widgetId: Id<"widgets">,
  changes: WidgetSettings | Pick<Doc<"widgets">, "tagFilter">
) {
  const widgets = store.getQuery(api.widgets.list, { projectId })
  if (widgets) {
    store.setQuery(
      api.widgets.list,
      { projectId },
      widgets.map((item) =>
        item._id === widgetId ? { ...item, ...changes } : item
      )
    )
  }
}
