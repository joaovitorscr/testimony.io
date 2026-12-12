"use client"

import { api } from "@convex/_generated/api"
import { useMutation } from "convex/react"
import { ConvexError } from "convex/values"
import { TagsIcon } from "lucide-react"
import { useState } from "react"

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
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"

import type { Testimonial } from "./testimonial-card"

export function EditTags({ testimonial }: { testimonial: Testimonial }) {
  const setTags = useMutation(api.testimonials.setTags)
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const id = `tags-${testimonial._id}`

  async function save(value: string) {
    setSaving(true)
    try {
      const tags = value
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean)
      await setTags({ id: testimonial._id, tags })
      setOpen(false)
    } catch (cause) {
      setError(
        cause instanceof ConvexError ? String(cause.data) : "Couldn't save tags"
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setError("")
        setOpen(next)
      }}
    >
      <DialogTrigger asChild>
        <Button
          variant="ghost-muted"
          size="sm"
          className="mr-auto"
          disabled={saving}
        >
          <TagsIcon data-icon="inline-start" />
          {testimonial.tags.length ? "Edit tags" : "Add tags"}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Testimonial tags</DialogTitle>
          <DialogDescription>
            Tags are private to your team. Choose a tag on Display to show only
            matching approvals.
          </DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            void save(
              String(new FormData(event.currentTarget).get("tags") ?? "")
            )
          }}
        >
          <Field data-invalid={Boolean(error)}>
            <FieldLabel htmlFor={id}>Tags</FieldLabel>
            <Input
              id={id}
              name="tags"
              defaultValue={testimonial.tags.join(", ")}
              placeholder="homepage, enterprise"
              aria-invalid={Boolean(error)}
              aria-describedby={`${id}-hint`}
              onChange={() => setError("")}
            />
            <FieldDescription id={`${id}-hint`}>
              Separate up to 10 tags with commas. Leave blank to remove all
              tags.
            </FieldDescription>
            <FieldError>{error}</FieldError>
          </Field>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="ghost" size="sm" type="button">
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" size="sm" disabled={saving}>
              Save tags
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
