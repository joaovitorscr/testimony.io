"use client"

import { api } from "@convex/_generated/api"
import { useMutation } from "convex/react"
import {
  ArchiveIcon,
  CheckIcon,
  LinkIcon,
  PinIcon,
  PinOffIcon,
  Trash2Icon,
  UndoIcon,
} from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { env } from "@/env"
import { useCopy } from "@/hooks/use-copy"

import type { Testimonial } from "./testimonial-card"

type Status = Testimonial["status"]

const DONE: Record<Status, string> = {
  approved: "Testimonial approved.",
  archived: "Testimonial archived.",
  pending: "Moved back to pending.",
}

function CopyTestimonialLink({
  id,
  disabled,
}: {
  id: Testimonial["_id"]
  disabled: boolean
}) {
  const { copy } = useCopy()
  const url = new URL(`/t/${id}`, env.NEXT_PUBLIC_APP_URL).href
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost-muted"
          size="icon-sm"
          aria-label="Copy testimonial link"
          disabled={disabled}
          onClick={() => {
            void copy(url, "Testimonial link copied")
          }}
        >
          <LinkIcon />
        </Button>
      </TooltipTrigger>
      <TooltipContent>Copy testimonial link</TooltipContent>
    </Tooltip>
  )
}

function DeleteButton({ testimonial }: { testimonial: Testimonial }) {
  const [open, setOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const remove = useMutation(api.testimonials.remove)

  const handleDelete = async () => {
    setIsDeleting(true)
    try {
      await remove({ id: testimonial._id })
      setOpen(false)
      toast.success("Testimonial deleted")
    } catch {
      toast.error("Couldn't delete the testimonial")
    }
    setIsDeleting(false)
  }

  return (
    <>
      <Button
        type="button"
        variant="destructive-ghost"
        size="sm"
        onClick={() => {
          setOpen(true)
        }}
      >
        <Trash2Icon data-icon="inline-start" />
        Delete
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this testimonial?</DialogTitle>
            <DialogDescription className="[overflow-wrap:anywhere]">
              {testimonial.customerName}&apos;s testimonial and photo are
              deleted for good.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost" size="sm">
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isDeleting}
              onClick={() => {
                void handleDelete()
              }}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

/** The review buttons for a testimonial, depending on where it is now. */
export function TestimonialActions({
  testimonial,
  compact = false,
  readOnly = false,
}: {
  testimonial: Testimonial
  compact?: boolean
  readOnly?: boolean
}) {
  const [busy, setBusy] = useState(false)
  const setStatus = useMutation(api.testimonials.setStatus)
  const setFeatured = useMutation(api.testimonials.setFeatured)

  const toggleFeatured = async () => {
    const featured = !testimonial.featured
    setBusy(true)
    try {
      await setFeatured({ id: testimonial._id, featured })
      toast.success(
        featured
          ? "Testimonial featured."
          : "This testimonial is no longer featured."
      )
    } catch {
      toast.error("Couldn't update the testimonial")
    } finally {
      setBusy(false)
    }
  }

  const update = async (status: Status) => {
    try {
      await setStatus({ id: testimonial._id, status })
      return true
    } catch {
      toast.error("Couldn't update the testimonial")
      return false
    }
  }

  const move = async (status: Status) => {
    const previous = testimonial.status
    setBusy(true)
    if (await update(status)) {
      toast.success(
        status === "archived" && previous === "pending"
          ? "Archived. It won't show on your site."
          : DONE[status],
        {
          action: {
            label: "Undo",
            onClick: () => {
              void update(previous)
            },
          },
        }
      )
    }
    setBusy(false)
  }

  const button = (status: Status, label: string, primary = false) => {
    const Icon = {
      approved: CheckIcon,
      archived: ArchiveIcon,
      pending: UndoIcon,
    }[status]
    return (
      <Button
        key={status}
        type="button"
        variant={primary ? "default" : "ghost-muted"}
        size={compact ? "xs" : "sm"}
        disabled={busy || readOnly}
        onClick={() => {
          void move(status)
        }}
      >
        <Icon data-icon="inline-start" />
        {label}
      </Button>
    )
  }

  if (testimonial.status === "pending") {
    return [button("approved", "Approve", true), button("archived", "Archive")]
  }
  if (testimonial.status === "approved") {
    const Icon = testimonial.featured ? PinOffIcon : PinIcon
    return (
      <>
        <CopyTestimonialLink id={testimonial._id} disabled={busy || readOnly} />
        <Button
          type="button"
          variant="ghost"
          size={compact ? "xs" : "sm"}
          disabled={busy || readOnly}
          onClick={() => {
            void toggleFeatured()
          }}
        >
          <Icon data-icon="inline-start" />
          {testimonial.featured ? "Unfeature" : "Feature"}
        </Button>
        {button("archived", "Archive")}
      </>
    )
  }
  return [
    button("approved", "Approve"),
    <DeleteButton key="delete" testimonial={testimonial} />,
  ]
}
