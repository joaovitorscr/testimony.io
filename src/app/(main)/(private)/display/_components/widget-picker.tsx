"use client"

import { api } from "@convex/_generated/api"
import { useMutation } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { ConvexError } from "convex/values"
import { PencilIcon, PlusIcon, Trash2Icon } from "lucide-react"
import { type ReactElement, useState } from "react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

type Widgets = FunctionReturnType<typeof api.widgets.list>

export function WidgetPicker({
  widgets,
  widget,
  onSelect,
}: {
  widgets: Widgets
  widget: Widgets[number]
  onSelect: (id: string) => void
}) {
  const create = useMutation(api.widgets.create)
  const rename = useMutation(api.widgets.rename)
  const remove = useMutation(api.widgets.remove)
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select value={widget._id} onValueChange={onSelect}>
        <SelectTrigger
          aria-label="Widget"
          className="w-full min-w-0 sm:w-72 pointer-coarse:min-h-11"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent
          position="popper"
          align="start"
          className="max-w-[calc(100vw-3rem)]"
        >
          <SelectGroup>
            {widgets.map((item, index) => (
              <SelectItem
                key={item._id}
                value={item._id}
                className="pointer-coarse:min-h-11"
              >
                <span className="truncate">{item.name}</span>
                {index === 0 && (
                  <span className="shrink-0 text-compact text-muted-foreground">
                    Wall &amp; dashboard
                  </span>
                )}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      <WidgetDialog
        key={`rename-${widget._id}`}
        title="Rename widget"
        description="Only your team sees this name. The embed and API URL stay the same."
        confirm="Save name"
        initialName={widget.name}
        onSubmit={async (name) => {
          await rename({ widgetId: widget._id, name })
        }}
      >
        <Button variant="ghost-muted" size="sm">
          <PencilIcon data-icon="inline-start" />
          Rename
        </Button>
      </WidgetDialog>
      {widget._id !== widgets[0]._id && (
        <WidgetDialog
          key={`delete-${widget._id}`}
          title="Delete this widget?"
          description={`The embed and API URL for “${widget.name}” will stop working. This can’t be undone. Your testimonials will stay in the project.`}
          confirm="Delete widget"
          initialName={null}
          onSubmit={async () => {
            await remove({ widgetId: widget._id })
          }}
        >
          <Button variant="destructive-ghost" size="sm">
            <Trash2Icon data-icon="inline-start" />
            Delete
          </Button>
        </WidgetDialog>
      )}
      <WidgetDialog
        title="New widget"
        description="Give this widget a private name so your team knows where it’s used."
        confirm="Create widget"
        initialName=""
        onSubmit={async (name) => {
          onSelect(await create({ projectId: widget.projectId, name }))
        }}
      >
        <Button variant="outline" className="ml-auto">
          <PlusIcon data-icon="inline-start" />
          New widget
        </Button>
      </WidgetDialog>
    </div>
  )
}

function WidgetDialog({
  children,
  title,
  description,
  confirm,
  initialName,
  onSubmit,
}: {
  children: ReactElement
  title: string
  description: string
  confirm: string
  initialName: string | null
  onSubmit: (name: string) => Promise<void>
}) {
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const deleting = initialName === null

  async function submit(name: string) {
    setSaving(true)
    try {
      await onSubmit(name)
      setOpen(false)
    } catch (cause) {
      setError(
        cause instanceof ConvexError
          ? String(cause.data)
          : "Couldn't save the widget"
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!saving) {
          setError("")
          setOpen(next)
        }
      }}
    >
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="[overflow-wrap:anywhere]">
            {description}
          </DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            void submit(
              String(new FormData(event.currentTarget).get("name") ?? "")
            )
          }}
        >
          {!deleting && (
            <Field data-invalid={Boolean(error)}>
              <FieldLabel htmlFor="widget-name">Widget name</FieldLabel>
              <Input
                id="widget-name"
                name="name"
                defaultValue={initialName}
                placeholder="Pricing page"
                required
                maxLength={50}
                aria-invalid={Boolean(error)}
                onChange={() => setError("")}
              />
            </Field>
          )}
          <FieldError>{error}</FieldError>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost" disabled={saving}>
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="submit"
              variant={deleting ? "destructive" : "default"}
              disabled={saving}
            >
              {confirm}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
