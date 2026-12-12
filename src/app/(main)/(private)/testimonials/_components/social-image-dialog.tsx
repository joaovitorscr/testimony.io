"use client"

import { DownloadIcon, ImageIcon } from "lucide-react"
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { toast } from "sonner"

import { useProject } from "@/components/project-context"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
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
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { drawSocialImage, formats } from "@/lib/social-image"

import type { Testimonial } from "./testimonial-card"

function useImage(source: string | File | null) {
  const [loaded, setLoaded] = useState<{
    source: string | File
    image: HTMLImageElement | null
  }>()
  useEffect(() => {
    if (!source) return
    const image = new Image()
    image.crossOrigin = "anonymous"
    let active = true
    image.src =
      typeof source === "string" ? source : URL.createObjectURL(source)
    void image.decode().then(
      () => {
        if (active) setLoaded({ source, image })
      },
      () => {
        if (active) setLoaded({ source, image: null })
      }
    )
    return () => {
      active = false
      if (typeof source !== "string") URL.revokeObjectURL(image.src)
    }
  }, [source])
  if (!source) return null
  return loaded?.source === source ? loaded.image : undefined
}

function Editor({ testimonial }: { testimonial: Testimonial }) {
  const { project } = useProject()
  const [format, setFormat] = useState(formats[0])
  const [background, setBackground] = useState("#c9cec8")
  const [file, setFile] = useState<File | null>(null)
  const [showAvatar, setShowAvatar] = useState(true)
  const [permission, setPermission] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fonts, setFonts] = useState<{ serif: string; sans: string }>()
  const logoInput = useRef<HTMLInputElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const logo = useImage(file)
  const avatar = useImage(showAvatar ? testimonial.avatarUrl : null)
  const loading = !fonts || logo === undefined || avatar === undefined

  useEffect(() => {
    const style = getComputedStyle(document.body)
    const serif = style.getPropertyValue("--font-eb-garamond") || "serif"
    const sans = style.getPropertyValue("--font-geist") || "sans-serif"
    void Promise.allSettled([
      document.fonts.load(`40px ${serif}`, testimonial.text),
      document.fonts.load(
        `36px ${sans}`,
        testimonial.customerName + project.name
      ),
    ]).then(() => setFonts({ serif, sans }))
  }, [testimonial.text, testimonial.customerName, project.name])

  useLayoutEffect(() => {
    if (!canvas.current || loading) return
    canvas.current.width = format.width
    canvas.current.height = format.height
    setError(
      drawSocialImage(canvas.current, {
        ...fonts,
        project: project.name,
        text: testimonial.text,
        name: testimonial.customerName,
        role: [testimonial.customerTitle, testimonial.customerCompany]
          .filter(Boolean)
          .join(", "),
        logo,
        avatar,
        background,
      })
    )
  }, [
    avatar,
    background,
    fonts,
    format,
    loading,
    logo,
    project.name,
    testimonial,
  ])

  function download() {
    if (!permission || loading || error || !canvas.current) return
    canvas.current.toBlob((blob) => {
      if (!blob) {
        toast.error("Couldn’t save the image. Please try again.")
        return
      }
      const link = document.createElement("a")
      link.download = `testimonial-${format.name.toLowerCase()}.png`
      link.href = URL.createObjectURL(blob)
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 1000)
    }, "image/png")
  }

  return (
    <>
      <DialogHeader flush>
        <DialogTitle>Create social image</DialogTitle>
        <DialogDescription>
          Preview a PNG for social media. Nothing is posted automatically.
        </DialogDescription>
      </DialogHeader>
      <div className="grid min-w-0 gap-6 px-6 pb-6 md:grid-cols-[1.2fr_1fr]">
        <div className="relative flex h-64 min-w-0 items-center justify-center rounded-md bg-card p-4 md:h-96">
          <canvas
            ref={canvas}
            className="max-h-full max-w-full min-w-0 rounded-md object-contain"
            hidden={loading || Boolean(error)}
            aria-label={`Preview of ${testimonial.customerName}’s testimonial for ${project.name}`}
          />
          <output className="absolute inset-x-6 text-center text-sm text-muted-foreground">
            {loading ? "Preparing preview…" : error}
          </output>
        </div>
        <FieldGroup density="compact" className="min-w-0">
          <Field density="compact">
            <FieldLabel htmlFor="image-format">Format</FieldLabel>
            <Select
              value={format.name}
              onValueChange={(name) => {
                const next = formats.find((item) => item.name === name)
                if (next) setFormat(next)
              }}
            >
              <SelectTrigger
                id="image-format"
                className="pointer-coarse:min-h-11"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {formats.map(({ name, width, height }) => (
                    <SelectItem key={name} value={name}>
                      {name} · {width} × {height} px
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
          <Field density="compact">
            <FieldLabel htmlFor="image-background">Background</FieldLabel>
            <div className="flex items-center gap-3">
              <Input
                type="color"
                id="image-background"
                className="w-16"
                value={background}
                onChange={(event) => setBackground(event.target.value)}
              />
              <span className="font-mono text-xs text-muted-foreground">
                {background.toUpperCase()}
              </span>
            </div>
          </Field>
          <Field density="compact">
            <div className="flex min-h-6 items-center justify-between">
              <FieldLabel htmlFor="image-logo">Logo (optional)</FieldLabel>
              {file && (
                <Button
                  variant="link"
                  size="xs"
                  onClick={() => {
                    setFile(null)
                    if (logoInput.current) logoInput.current.value = ""
                  }}
                >
                  Remove
                </Button>
              )}
            </div>
            <Input
              ref={logoInput}
              id="image-logo"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            />
            <FieldDescription size="xs" aria-live="polite">
              {file && logo === null
                ? "Couldn’t read this logo. Using the project name."
                : "A local PNG, JPG or WebP replaces the project name."}
            </FieldDescription>
          </Field>
          {testimonial.avatarUrl && (
            <Field orientation="horizontal">
              <Checkbox
                id="image-avatar"
                checked={showAvatar && avatar !== null}
                disabled={showAvatar && avatar === null}
                onCheckedChange={(checked) => setShowAvatar(checked === true)}
              />
              <FieldLabel
                htmlFor="image-avatar"
                className="pointer-coarse:min-h-11"
              >
                {showAvatar && avatar === null
                  ? "Customer photo unavailable"
                  : "Include customer photo"}
              </FieldLabel>
            </Field>
          )}
        </FieldGroup>
      </div>
      <DialogFooter variant="muted" className="flex-col sm:items-center">
        <Field orientation="horizontal">
          <Checkbox
            id="image-permission"
            checked={permission}
            onCheckedChange={(checked) => setPermission(checked === true)}
          />
          <FieldLabel
            htmlFor="image-permission"
            className="pointer-coarse:min-h-11"
          >
            I have separate permission from the customer to share this image on
            social media.
          </FieldLabel>
        </Field>
        <Button
          disabled={!permission || loading || Boolean(error)}
          onClick={download}
        >
          <DownloadIcon data-icon="inline-start" />
          Download PNG
        </Button>
      </DialogFooter>
    </>
  )
}

export function SocialImageDialog({
  testimonial,
}: {
  testimonial: Testimonial
}) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm">
          <ImageIcon data-icon="inline-start" />
          Create image
        </Button>
      </DialogTrigger>
      <DialogContent
        flush
        className="max-h-[90dvh] overflow-y-auto md:max-w-3xl"
      >
        <Editor testimonial={testimonial} />
      </DialogContent>
    </Dialog>
  )
}
