"use client"

import { api } from "@convex/_generated/api"
import type { Doc } from "@convex/_generated/dataModel"
import { useQuery } from "convex/react"
import { useState } from "react"
import { useForm, useWatch } from "react-hook-form"

import { useProject } from "@/components/project-context"
import { Skeleton } from "@/components/ui/skeleton"
import type { WidgetSettings } from "@/components/widgets/types"

import { InstallSnippet } from "./install-snippet"
import { WidgetConfigurator } from "./widget-configurator"
import { WidgetPicker } from "./widget-picker"
import { WidgetPreview } from "./widget-preview"
import { WidgetViews } from "./widget-views"

/** Settings beside a live preview, with the embed code underneath. */
export function DisplayEditor() {
  const { project } = useProject()
  const [selected, setSelected] = useState<string>()
  const widgets = useQuery(api.widgets.list, { projectId: project._id })

  if (widgets === undefined) {
    return (
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <Skeleton className="h-96 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    )
  }

  const widget = widgets.find((item) => item._id === selected) ?? widgets[0]
  if (!widget) {
    return null
  }

  return (
    <>
      <WidgetPicker widgets={widgets} widget={widget} onSelect={setSelected} />
      <WidgetViews widget={widget} widgets={widgets} />
      <Editor key={widget._id} widget={widget} />
    </>
  )
}

/** The form lives here so the preview shows each change before it saves. */
function Editor({ widget }: { widget: Doc<"widgets"> }) {
  const { layout, order, theme, accentColor, showRating, showAvatar } = widget
  const form = useForm<WidgetSettings>({
    defaultValues: {
      layout,
      order,
      theme,
      accentColor,
      showRating,
      showAvatar,
    },
  })
  const [
    layoutValue,
    orderValue,
    themeValue,
    accentValue,
    ratingValue,
    avatarValue,
  ] = useWatch({
    control: form.control,
    name: [
      "layout",
      "order",
      "theme",
      "accentColor",
      "showRating",
      "showAvatar",
    ],
  })
  const settings: WidgetSettings = {
    layout: layoutValue,
    order: orderValue,
    theme: themeValue,
    accentColor: accentValue,
    showRating: ratingValue,
    showAvatar: avatarValue,
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <WidgetConfigurator widget={widget} form={form} />
        <WidgetPreview
          projectId={widget.projectId}
          settings={settings}
          tagFilter={widget.tagFilter}
        />
      </div>
      <InstallSnippet widgetId={widget._id} />
    </div>
  )
}
