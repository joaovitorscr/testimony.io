import { useTheme } from "next-themes"

import type { WidgetSettings } from "@/components/widgets/types"

export function useWidgetSurface(theme: WidgetSettings["theme"] | undefined) {
  const { systemTheme } = useTheme()
  return theme === "auto" ? (systemTheme ?? "light") : (theme ?? "light")
}
