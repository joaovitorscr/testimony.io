"use client"

import type { LucideIcon } from "lucide-react"
import dynamic from "next/dynamic"
import { type CSSProperties, type ReactNode, useState } from "react"
import {
  type Control,
  Controller,
  type FieldPath,
  type FieldValues,
} from "react-hook-form"

import { Badge } from "@/components/ui/badge"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from "@/components/ui/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import type { WidgetSettings } from "@/components/widgets/types"
import { cn } from "@/lib/utils"

const Chrome = dynamic(
  () => import("@uiw/react-color").then((mod) => mod.Chrome),
  {
    loading: () => <Skeleton className="h-60 w-[230px]" />,
  }
)

type FieldProps<Values extends FieldValues> = {
  control: Control<Values>
  name: FieldPath<Values>
}

const HEX = /^#[\da-f]{6}$/iu

/** A hairline card grouping related settings under a title and one-line description. */
export function SettingsSection({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <section className="rounded-md border border-border/80 bg-card">
      <div className="flex flex-col gap-1 border-b border-border px-5 py-4">
        <h2 className="font-normal tracking-snug text-card text-foreground">
          {title}
        </h2>
        <p className="text-compact text-muted-foreground">{description}</p>
      </div>
      <div className="flex flex-col gap-6 p-5">{children}</div>
    </section>
  )
}

export type ThemePreset = {
  name: string
  theme: WidgetSettings["theme"]
  accentColor: string
  /** Background, text and accent, as shown in the swatch strip. */
  swatches: string[]
}

/**
 * One-click theme and accent pairs. Picking one sets both fields; the row whose
 * pair matches the current values shows as active.
 */
export function ThemePresets({
  presets,
  theme,
  accentColor,
  onSelect,
}: {
  presets: ThemePreset[]
  theme: WidgetSettings["theme"]
  accentColor: string
  onSelect: (preset: ThemePreset) => void
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium text-foreground">Presets</p>
        <p className="text-compact text-muted-foreground">
          Set the theme and accent together, then fine-tune below.
        </p>
      </div>
      <div className="overflow-hidden rounded-md border border-border bg-panel">
        <div className="grid grid-cols-[minmax(0,1fr)_auto_3.5rem] items-center gap-1 border-b border-border bg-card/70 px-3 py-2 font-mono text-label font-medium tracking-label text-muted-foreground uppercase sm:gap-4">
          <span>Name</span>
          <span>Colors</span>
          <span className="sr-only">Status</span>
        </div>
        <ul>
          {presets.map((preset) => {
            const active =
              preset.theme === theme &&
              preset.accentColor.toLowerCase() === accentColor.toLowerCase()
            return (
              <li
                key={preset.name}
                className="border-b border-border last:border-b-0"
              >
                <button
                  type="button"
                  aria-pressed={active}
                  className={cn(
                    "grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto_3.5rem] items-center gap-1 px-3 py-2.5 text-left text-compact transition-colors outline-none hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset sm:gap-4",
                    active && "bg-muted/30"
                  )}
                  onClick={() => {
                    onSelect(preset)
                  }}
                >
                  <span className="truncate font-medium text-foreground">
                    {preset.name}
                  </span>
                  <span className="flex items-center gap-1" aria-hidden="true">
                    {preset.swatches.map((color) => (
                      <span
                        key={color}
                        className="size-3 rounded swatch ring-1 ring-border ring-inset sm:size-4"
                        style={{ "--swatch": color } as CSSProperties}
                      />
                    ))}
                  </span>
                  <span className="flex justify-end">
                    {active && <Badge variant="mint">Active</Badge>}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}

/** Hex text input that only commits complete `#rrggbb` values. */
function HexInput({
  id,
  value,
  onChange,
}: {
  id: string
  value: string
  onChange: (value: string) => void
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const shown = draft ?? value
  const invalid = draft !== null && !HEX.test(draft)

  return (
    <InputGroupInput
      id={id}
      value={shown}
      autoCapitalize="none"
      autoCorrect="off"
      enterKeyHint="done"
      spellCheck={false}
      autoComplete="off"
      aria-invalid={invalid}
      mono
      compact
      uppercase
      onChange={(event) => {
        const raw = event.target.value.trim()
        const next = raw.startsWith("#") ? raw : `#${raw}`
        setDraft(next)
        if (HEX.test(next)) {
          onChange(next.toLowerCase())
        }
      }}
      onBlur={() => {
        setDraft(null)
      }}
    />
  )
}

export function ColorField<Values extends FieldValues>({
  control,
  name,
  label,
  description,
}: FieldProps<Values> & { label: string; description: string }) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <Field>
          <FieldContent>
            <FieldLabel htmlFor={`widget-${name}`}>{label}</FieldLabel>
            <FieldDescription>{description}</FieldDescription>
          </FieldContent>
          <InputGroup className="max-w-56">
            <InputGroupAddon>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label={`Pick ${label.toLowerCase()}`}
                    className="size-5 cursor-pointer rounded swatch ring-1 ring-border outline-none ring-inset focus-visible:ring-2 focus-visible:ring-ring/50"
                    style={{ "--swatch": field.value } as CSSProperties}
                  />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" flush>
                  <Chrome
                    className="bg-background!"
                    color={field.value}
                    onChange={(color) => {
                      field.onChange(color.hex)
                    }}
                  />
                </DropdownMenuContent>
              </DropdownMenu>
            </InputGroupAddon>
            <HexInput
              id={`widget-${name}`}
              value={field.value}
              onChange={(value) => {
                field.onChange(value)
              }}
            />
          </InputGroup>
        </Field>
      )}
    />
  )
}

export type ChoiceOption = {
  id: string
  title: string
  description: string
  icon: LucideIcon
}

/** Radio choices rendered as selectable cards, `columns` wide on roomy screens. */
export function ChoiceField<Values extends FieldValues>({
  control,
  name,
  legend,
  options,
  columns = 2,
}: FieldProps<Values> & {
  legend: string
  options: ChoiceOption[]
  columns?: 2 | 3
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <FieldSet>
          <FieldLegend variant="label">{legend}</FieldLegend>
          <RadioGroup
            name={field.name}
            value={field.value}
            className={
              columns === 3
                ? "grid-cols-[repeat(auto-fit,minmax(min(100%,7rem),1fr))]"
                : "grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))]"
            }
            onValueChange={(value) => {
              field.onChange(value)
            }}
          >
            {options.map((option) => (
              <FieldLabel
                key={option.id}
                htmlFor={`widget-${name}-${option.id}`}
              >
                <Field orientation="horizontal" variant="choice">
                  <FieldContent className="min-w-0 [overflow-wrap:anywhere]">
                    <option.icon className="size-4 text-muted-foreground" />
                    <FieldTitle>{option.title}</FieldTitle>
                    <FieldDescription size="xs">
                      {option.description}
                    </FieldDescription>
                  </FieldContent>
                  <RadioGroupItem
                    value={option.id}
                    id={`widget-${name}-${option.id}`}
                  />
                </Field>
              </FieldLabel>
            ))}
          </RadioGroup>
        </FieldSet>
      )}
    />
  )
}

export function SwitchField<Values extends FieldValues>({
  control,
  name,
  label,
  description,
}: FieldProps<Values> & { label: string; description: string }) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <Field orientation="horizontal">
          <FieldContent>
            <FieldLabel htmlFor={`widget-${name}`}>{label}</FieldLabel>
            <FieldDescription>{description}</FieldDescription>
          </FieldContent>
          <Switch
            id={`widget-${name}`}
            name={field.name}
            checked={field.value}
            onCheckedChange={(checked) => {
              field.onChange(checked)
            }}
          />
        </Field>
      )}
    />
  )
}
