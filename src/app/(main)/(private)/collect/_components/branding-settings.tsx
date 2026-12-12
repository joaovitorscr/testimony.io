"use client"

import { api } from "@convex/_generated/api"
import { DEFAULT_PROMPT, HEX_COLOR, LOGO_SIZE } from "@convex/lib/collect"
import { useMutation, useQuery } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { ConvexError } from "convex/values"
import { useTheme } from "next-themes"
import { useRef, useState } from "react"
import { toast } from "sonner"

import {
  CollectionBrand,
  CollectionSurface,
} from "@/components/collection-brand"
import { useProject } from "@/components/project-context"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"

const imageTypes = ["image/png", "image/jpeg", "image/webp"]

async function prepareLogo(file: File) {
  if (!imageTypes.includes(file.type) || file.size > 2 * 1024 * 1024) {
    throw new Error("Choose a PNG, JPEG or WebP up to 2 MB.")
  }
  const image = await createImageBitmap(file)
  const scale = Math.min(1, LOGO_SIZE / Math.max(image.width, image.height))
  const canvas = document.createElement("canvas")
  canvas.width = Math.max(1, Math.round(image.width * scale))
  canvas.height = Math.max(1, Math.round(image.height * scale))
  const context = canvas.getContext("2d")
  if (!context) throw new Error("Couldn't read this image.")
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  image.close()
  return canvas.toDataURL("image/png")
}

export function BrandingSettings() {
  const { project } = useProject()
  const settings = useQuery(api.branding.settings, { projectId: project._id })
  const [open, setOpen] = useState(false)
  return (
    <Card>
      <CardHeader>
        <CardTitle>Branding</CardTitle>
        <CardDescription>
          Add your logo and accent color to the collection form.
        </CardDescription>
        <CardAction>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="sm" variant="outline" disabled={!settings}>
                Customize
              </Button>
            </DialogTrigger>
            {settings && (
              <DialogContent className="max-h-[90dvh] overflow-y-auto">
                <BrandingEditor
                  settings={settings}
                  onSaved={() => setOpen(false)}
                />
              </DialogContent>
            )}
          </Dialog>
        </CardAction>
      </CardHeader>
    </Card>
  )
}

function BrandingEditor({
  settings,
  onSaved,
}: {
  settings: FunctionReturnType<typeof api.branding.settings>
  onSaved: () => void
}) {
  const { project } = useProject()
  const save = useMutation(api.branding.save)
  const input = useRef<HTMLInputElement>(null)
  const { resolvedTheme } = useTheme()
  const [draftColor, setColor] = useState<string>()
  const color = draftColor ?? settings.accentColor ?? ""
  const [logo, setLogo] = useState<string | null>()
  const [reading, setReading] = useState(false)
  const [saving, setSaving] = useState(false)
  const logoUrl = logo === undefined ? settings.logoUrl : logo
  const invalid = color !== "" && !HEX_COLOR.test(color)
  const busy = reading || saving
  const changed =
    (color || null) !== settings.accentColor || logoUrl !== settings.logoUrl

  async function selectFile(file: File) {
    setReading(true)
    try {
      setLogo(await prepareLogo(file))
    } catch {
      toast.error("Choose a valid PNG, JPEG or WebP up to 2 MB.")
    } finally {
      setReading(false)
    }
  }

  async function publish() {
    setSaving(true)
    try {
      await save({
        projectId: project._id,
        accentColor: color || null,
        logo:
          typeof logo === "string"
            ? await (await fetch(logo)).arrayBuffer()
            : logo,
      })
      onSaved()
      toast.success("Branding saved")
    } catch (error) {
      toast.error(
        error instanceof ConvexError
          ? String(error.data)
          : "Couldn't save branding"
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Collection branding</DialogTitle>
        <DialogDescription>
          Preview your changes before saving them to the public form.
        </DialogDescription>
      </DialogHeader>
      <CollectionSurface preview accentColor={color}>
        <CollectionBrand name={project.name} logoUrl={logoUrl} />
        <p
          dir="auto"
          className="font-display text-title leading-title tracking-headline text-balance"
        >
          {project.prompt ?? DEFAULT_PROMPT}
        </p>
        <Button asChild data-collection-submit="">
          <span>Send testimonial</span>
        </Button>
      </CollectionSurface>
      <FieldGroup density="compact">
        <Field orientation="horizontal" className="flex-wrap">
          <FieldContent className="min-w-36">
            <FieldLabel htmlFor="collection-logo">Logo</FieldLabel>
            <FieldDescription>PNG, JPEG or WebP up to 2 MB.</FieldDescription>
          </FieldContent>
          <input
            ref={input}
            id="collection-logo"
            type="file"
            className="hidden"
            accept={imageTypes.join(",")}
            disabled={busy}
            onChange={(event) => {
              const file = event.target.files?.item(0)
              event.target.value = ""
              if (file) void selectFile(file)
            }}
          />
          <div className="flex gap-2">
            {logoUrl && (
              <Button
                size="sm"
                variant="ghost"
                disabled={busy}
                onClick={() => setLogo(null)}
              >
                Remove
              </Button>
            )}
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => input.current?.click()}
            >
              {logoUrl ? "Change logo" : "Upload logo"}
            </Button>
          </div>
        </Field>
        <Field
          orientation="horizontal"
          data-invalid={invalid}
          className="flex-wrap"
        >
          <FieldContent className="min-w-36">
            <FieldLabel htmlFor="collection-color">Accent color</FieldLabel>
            <FieldDescription id="color-help">
              Use #RRGGBB or leave blank for the default.
            </FieldDescription>
          </FieldContent>
          <div className="flex items-center gap-2">
            <Input
              type="color"
              aria-label="Pick accent color"
              className="w-14"
              disabled={busy}
              value={
                color && !invalid
                  ? color
                  : resolvedTheme === "dark"
                    ? "#ecebe6"
                    : "#26251e"
              }
              onChange={(event) => setColor(event.target.value)}
            />
            <Input
              mono
              id="collection-color"
              placeholder="Default"
              className="w-28"
              disabled={busy}
              aria-invalid={invalid}
              aria-describedby="color-help"
              value={color}
              onChange={(event) => setColor(event.target.value)}
            />
          </div>
        </Field>
      </FieldGroup>
      <DialogFooter>
        <Button
          variant="ghost"
          disabled={busy || (!color && !logoUrl)}
          onClick={() => {
            setColor("")
            setLogo(null)
          }}
        >
          Reset to defaults
        </Button>
        <Button disabled={busy || invalid || !changed} onClick={publish}>
          {saving ? "Saving…" : "Save changes"}
        </Button>
      </DialogFooter>
    </>
  )
}
