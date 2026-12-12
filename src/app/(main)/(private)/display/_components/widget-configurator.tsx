"use client"

import { api } from "@convex/_generated/api"
import type { Doc, Id } from "@convex/_generated/dataModel"
import { useMutation } from "convex/react"
import {
  ArrowDownIcon,
  ArrowUpIcon,
  Columns3Icon,
  GalleryHorizontalIcon,
  LayoutGridIcon,
  ListIcon,
  MoonIcon,
  QuoteIcon,
  StarIcon,
  SunIcon,
  SunMoonIcon,
} from "lucide-react"
import { useEffect } from "react"
import { type UseFormReturn, useWatch } from "react-hook-form"
import { toast } from "sonner"
import { useDebouncedCallback } from "use-debounce"

import type { WidgetSettings } from "@/components/widgets/types"
import { updateCachedWidget } from "@/lib/widget-cache"

import { TagFilter } from "./tag-filter"
import {
  type ChoiceOption,
  ChoiceField,
  ColorField,
  SettingsSection,
  SwitchField,
  type ThemePreset,
  ThemePresets,
} from "./widget-fields"

const layoutOptions = [
  {
    id: "grid",
    title: "Grid",
    description: "Cards wrap to fit the width.",
    icon: LayoutGridIcon,
  },
  {
    id: "list",
    title: "List",
    description: "One card per row.",
    icon: ListIcon,
  },
  {
    id: "carousel",
    title: "Carousel",
    description: "Visitors step through quotes.",
    icon: GalleryHorizontalIcon,
  },
  {
    id: "single",
    title: "Single quote",
    description: "Only the first matching quote.",
    icon: QuoteIcon,
  },
  {
    id: "masonry",
    title: "Masonry",
    description: "Cards stack in columns.",
    icon: Columns3Icon,
  },
  {
    id: "badge",
    title: "Rating badge",
    description: "Average and rating count.",
    icon: StarIcon,
  },
] satisfies (ChoiceOption & { id: WidgetSettings["layout"] })[]

const orderOptions: ChoiceOption[] = [
  {
    id: "newest",
    title: "Newest first",
    description: "Fresh quotes on top.",
    icon: ArrowUpIcon,
  },
  {
    id: "oldest",
    title: "Oldest first",
    description: "In the order they came.",
    icon: ArrowDownIcon,
  },
]

const themeOptions: ChoiceOption[] = [
  {
    id: "light",
    title: "Light",
    description: "For light pages.",
    icon: SunIcon,
  },
  { id: "dark", title: "Dark", description: "For dark pages.", icon: MoonIcon },
  {
    id: "auto",
    title: "Auto",
    description: "Follows the visitor's light or dark setting.",
    icon: SunMoonIcon,
  },
]

const themePresets: ThemePreset[] = [
  {
    name: "Paper",
    theme: "light",
    accentColor: "#f54e00",
    swatches: ["#f7f7f4", "#26251e", "#f54e00"],
  },
  {
    name: "Carbon",
    theme: "dark",
    accentColor: "#ff6a2b",
    swatches: ["#17181a", "#ecebe6", "#ff6a2b"],
  },
  {
    name: "Blueprint",
    theme: "light",
    accentColor: "#1f5fd0",
    swatches: ["#eef1f4", "#1c2833", "#1f5fd0"],
  },
  {
    name: "Sepia",
    theme: "light",
    accentColor: "#b4461a",
    swatches: ["#f3ead9", "#2b2418", "#b4461a"],
  },
]

/** Widget settings form. Every change is saved after a short pause. */
export function WidgetConfigurator({
  widget,
  form,
}: {
  widget: Doc<"widgets">
  form: UseFormReturn<WidgetSettings>
}) {
  const updateSettings = useMutation(
    api.widgets.updateSettings
  ).withOptimisticUpdate((store, { widgetId, settings }) => {
    updateCachedWidget(store, widget.projectId, widgetId, settings)
  })

  const save = useDebouncedCallback(
    async (widgetId: Id<"widgets">, settings: WidgetSettings) => {
      try {
        await updateSettings({ widgetId, settings })
      } catch {
        toast.error("Couldn't save the widget settings")
      }
    },
    500
  )

  useEffect(
    () =>
      form.subscribe({
        formState: { values: true },
        callback: ({ values }) => {
          void save(widget._id, values)
        },
      }),
    [form, save, widget._id]
  )

  useEffect(
    () => () => {
      void save.flush()
    },
    [save]
  )

  const { control } = form
  const [theme, accentColor, layout] = useWatch({
    control,
    name: ["theme", "accentColor", "layout"],
  })

  return (
    <form id="form-widget-configurator" className="flex min-w-0 flex-col gap-4">
      <p className="text-compact text-muted-foreground">
        Changes save automatically.
      </p>

      <SettingsSection
        title="Testimonials"
        description="Matching featured quotes appear first."
      >
        <TagFilter widget={widget} />
        <ChoiceField
          control={control}
          name="layout"
          legend="Layout"
          options={layoutOptions}
        />
        {layout === "badge" && (
          <p className="text-compact text-muted-foreground">
            Only rated quotes count toward the average. If ratings are hidden or
            unavailable, the badge shows the number of matching testimonials.
          </p>
        )}
        <ChoiceField
          control={control}
          name="order"
          legend="Order"
          options={orderOptions}
        />
      </SettingsSection>

      <SettingsSection
        title="Appearance"
        description="Match the widget to the page it sits on."
      >
        <ThemePresets
          presets={themePresets}
          theme={theme}
          accentColor={accentColor}
          onSelect={(preset) => {
            form.setValue("theme", preset.theme, { shouldDirty: true })
            form.setValue("accentColor", preset.accentColor, {
              shouldDirty: true,
            })
          }}
        />
        <ChoiceField
          control={control}
          name="theme"
          legend="Theme"
          options={themeOptions}
          columns={3}
        />
        <ColorField
          control={control}
          name="accentColor"
          label="Accent color"
          description="Used for stars and photo initials."
        />
      </SettingsSection>

      <SettingsSection
        title="Visibility"
        description="Choose what each card shows."
      >
        <SwitchField
          control={control}
          name="showRating"
          label="Star rating"
          description="When the customer gave one."
        />
        <SwitchField
          control={control}
          name="showAvatar"
          label="Photo"
          description="The customer's photo or initials."
        />
      </SettingsSection>
    </form>
  )
}
