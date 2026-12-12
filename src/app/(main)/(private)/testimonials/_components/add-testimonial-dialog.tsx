"use client"

import { api } from "@convex/_generated/api"
import { COLLECT_LIMITS } from "@convex/lib/collect"
import { useMutation } from "convex/react"
import type { FunctionArgs } from "convex/server"
import { ConvexError } from "convex/values"
import { PlusIcon } from "lucide-react"
import { useState } from "react"
import { useForm, type UseFormRegister } from "react-hook-form"
import { toast } from "sonner"

import { useProject } from "@/components/project-context"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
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
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"

export type Feedback = Omit<
  FunctionArgs<typeof api.testimonials.addManual>,
  "projectId" | "permissionConfirmed"
>
const { name, detail, text, source } = COLLECT_LIMITS

export function AddTestimonialDialog({ onAdded }: { onAdded: () => void }) {
  const { project } = useProject()
  const addManual = useMutation(api.testimonials.addManual)
  const [open, setOpen] = useState(false)
  const form = useForm<Feedback>()
  const [permissionConfirmed, setPermissionConfirmed] = useState(false)
  const { isSubmitting } = form.formState

  const submit = async (values: Feedback) => {
    try {
      await addManual({
        ...values,
        projectId: project._id,
        permissionConfirmed,
      })
      setOpen(false)
      onAdded()
      toast.success("Testimonial added to Pending")
    } catch (error) {
      toast.error(
        error instanceof ConvexError
          ? String(error.data)
          : "Couldn't add the testimonial. Please try again."
      )
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (isSubmitting) return
        if (next) {
          form.reset()
          setPermissionConfirmed(false)
        }
        setOpen(next)
      }}
    >
      <DialogTrigger asChild>
        <Button type="button">
          <PlusIcon data-icon="inline-start" />
          Add testimonial
        </Button>
      </DialogTrigger>
      <DialogContent flush showCloseButton={!isSubmitting}>
        <DialogHeader flush>
          <DialogTitle>Add testimonial</DialogTitle>
          <DialogDescription>
            Paste feedback you already received. It stays private until a
            project member approves it.
          </DialogDescription>
        </DialogHeader>
        <form
          autoComplete="off"
          onSubmit={(event) => {
            void form.handleSubmit(submit)(event)
          }}
        >
          <div className="px-6 pb-5">
            <FieldGroup density="compact">
              <FeedbackFields register={form.register} />
              <Field orientation="horizontal">
                <Checkbox
                  id="manual-permission"
                  required
                  checked={permissionConfirmed}
                  onCheckedChange={(value) =>
                    setPermissionConfirmed(value === true)
                  }
                />
                <FieldLabel
                  htmlFor="manual-permission"
                  className="pointer-coarse:min-h-11"
                >
                  I have permission to publish this testimonial and the
                  customer’s details.
                </FieldLabel>
              </Field>
            </FieldGroup>
          </div>
          <DialogFooter variant="muted">
            <DialogClose asChild>
              <Button type="button" variant="ghost" disabled={isSubmitting}>
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="submit"
              className="min-w-32"
              disabled={!permissionConfirmed || isSubmitting}
            >
              {isSubmitting ? "Adding..." : "Add to pending"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function FeedbackFields({
  register,
}: {
  register: UseFormRegister<Feedback>
}) {
  return (
    <>
      <Field density="compact">
        <FieldLabel htmlFor="manual-text">Testimonial</FieldLabel>
        <Textarea
          {...register("text")}
          id="manual-text"
          required
          minLength={text.min}
          maxLength={text.max}
          placeholder="Paste the customer's words here"
          className="max-h-48 min-h-24"
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field density="compact">
          <FieldLabel htmlFor="manual-name">Customer name</FieldLabel>
          <Input
            {...register("customerName")}
            id="manual-name"
            required
            maxLength={name.max}
          />
        </Field>
        <Field density="compact">
          <FieldLabel htmlFor="manual-rating">Rating (optional)</FieldLabel>
          <Input
            {...register("rating", {
              setValueAs: (value: string) =>
                value === "" ? undefined : Number(value),
            })}
            id="manual-rating"
            type="number"
            min={1}
            max={5}
            placeholder="1 to 5"
          />
        </Field>
        <Field density="compact">
          <FieldLabel htmlFor="manual-title">Role (optional)</FieldLabel>
          <Input
            {...register("customerTitle")}
            id="manual-title"
            maxLength={detail.max}
          />
        </Field>
        <Field density="compact">
          <FieldLabel htmlFor="manual-company">Company (optional)</FieldLabel>
          <Input
            {...register("customerCompany")}
            id="manual-company"
            maxLength={detail.max}
          />
        </Field>
      </div>
      <Field density="compact">
        <FieldLabel htmlFor="manual-source">Source (optional)</FieldLabel>
        <Input
          {...register("source")}
          id="manual-source"
          maxLength={source.max}
          placeholder="Email, support ticket or link"
          aria-describedby="manual-source-note"
        />
        <FieldDescription id="manual-source-note" size="xs">
          Only project members can see the source.
        </FieldDescription>
      </Field>
    </>
  )
}
