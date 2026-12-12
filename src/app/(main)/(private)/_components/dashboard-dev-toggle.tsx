"use client"

import { parseAsStringLiteral, useQueryState } from "nuqs"
import type { ReactNode } from "react"

import { ProjectContext, useProject } from "@/components/project-context"
import { Button } from "@/components/ui/button"

import {
  DASHBOARD_DATA_MODES,
  DASHBOARD_FIXTURES,
  type DashboardFixtureMode,
  type DashboardDataMode,
} from "./dashboard-fixtures"
import { DashboardContent } from "./dashboard-overview"

const OPTIONS: { value: DashboardDataMode; label: string }[] = [
  { value: "live", label: "Live" },
  { value: "demo", label: "Demo data" },
  { value: "worst", label: "Worst case" },
  { value: "empty", label: "Empty" },
  { value: "one", label: "One" },
  { value: "caught-up", label: "Caught up" },
]

/** Dev-only viewport switcher for flipping the dashboard between live, demo, and worst-case fixtures. */
function DashboardDevToggle({
  mode,
  onChange,
}: {
  mode: DashboardDataMode
  onChange: (mode: DashboardDataMode) => void
}) {
  return (
    <div className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom,0px))] left-1/2 z-50 -translate-x-1/2">
      <fieldset className="grid w-[calc(100vw-2rem)] min-w-0 grid-cols-3 items-center gap-0.5 rounded-lg border border-border bg-card/95 p-1 font-sans shadow-window backdrop-blur-sm sm:inline-flex sm:w-auto sm:rounded-full">
        <legend className="sr-only">Dashboard dataset</legend>
        {OPTIONS.map((option) => (
          <Button
            key={option.value}
            type="button"
            variant="segment"
            size="xs"
            aria-pressed={option.value === mode}
            onClick={() => {
              onChange(option.value)
            }}
          >
            {option.label}
          </Button>
        ))}
      </fieldset>
    </div>
  )
}
function FixtureDashboardOverview({ mode }: { mode: DashboardFixtureMode }) {
  const context = useProject()
  const fixture = DASHBOARD_FIXTURES[mode]

  return (
    <ProjectContext.Provider value={{ ...context, project: fixture.project }}>
      <DashboardContent
        readOnly
        counts={fixture.counts}
        approved={fixture.approved}
        preview={fixture.approved.slice(0, 2)}
        widget={fixture.widget}
        recentPending={fixture.pending}
      />
    </ProjectContext.Provider>
  )
}

export default function DevDashboardOverview({
  children,
}: {
  children: ReactNode
}) {
  const [mode, setMode] = useQueryState(
    "data",
    parseAsStringLiteral(DASHBOARD_DATA_MODES).withDefault("live")
  )

  return (
    <>
      {mode === "live" ? children : <FixtureDashboardOverview mode={mode} />}
      <div aria-hidden="true" className="h-28 shrink-0 sm:h-12" />
      <DashboardDevToggle
        mode={mode}
        onChange={(next) => {
          void setMode(next === "live" ? null : next)
        }}
      />
    </>
  )
}
