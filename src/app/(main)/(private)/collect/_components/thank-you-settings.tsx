"use client"

import { api } from "@convex/_generated/api"
import { THANK_YOU_LIMITS, thankYouSettings } from "@convex/lib/thankYou"
import { useMutation } from "convex/react"
import { ConvexError } from "convex/values"
import { type ChangeEvent, useState, useTransition } from "react"
import { toast } from "sonner"

import { useProject } from "@/components/project-context"
import { ThankYouMessage } from "@/components/thank-you-message"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"

const defaults = { heading: "", message: "", label: "", url: "" }

export function ThankYouSettings() {
  const { project } = useProject()
  return <ThankYouForm key={project._id} />
}

function ThankYouForm() {
  const { project } = useProject()
  const updateThankYou = useMutation(api.projects.updateThankYou)
  const [draft, setDraft] = useState<typeof defaults | null>(null)
  const [attempted, setAttempted] = useState(false)
  const [saving, startSaving] = useTransition()
  const values = draft ?? {
    heading: project.thankYou?.heading ?? "",
    message: project.thankYou?.message ?? "",
    label: project.thankYou?.link?.label ?? "",
    url: project.thankYou?.link?.url ?? "",
  }
  const { settings, error } = thankYouSettings(values)
  const invalid = attempted && Boolean(error)

  function field(name: keyof typeof values) {
    return {
      id: `thanks-${name}`,
      value: values[name],
      maxLength: THANK_YOU_LIMITS[name],
      disabled: saving,
      onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        setDraft({ ...values, [name]: event.target.value }),
    }
  }

  function save() {
    setAttempted(true)
    if (error || !draft || saving) return
    startSaving(async () => {
      try {
        await updateThankYou({ projectId: project._id, ...values })
        setDraft(null)
        setAttempted(false)
        toast.success("Thank-you page saved")
      } catch (cause) {
        toast.error(
          cause instanceof ConvexError
            ? String(cause.data)
            : "Couldn't save the thank-you page"
        )
      }
    })
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        save()
      }}
    >
      <Card variant="flush">
        <CardHeader variant="compact">
          <CardTitle>Thank-you page</CardTitle>
          <CardDescription>
            Choose what customers see after they send a testimonial. Leave the
            fields blank to use the default thank-you.
          </CardDescription>
        </CardHeader>
        <CardContent variant="compact">
          <div className="grid gap-6 lg:grid-cols-2">
            <FieldGroup density="compact">
              <Field density="compact">
                <FieldLabel htmlFor="thanks-heading">Heading</FieldLabel>
                <Input
                  {...field("heading")}
                  placeholder="Thanks for sharing!"
                />
              </Field>
              <Field density="compact">
                <FieldLabel htmlFor="thanks-message">Message</FieldLabel>
                <Textarea
                  {...field("message")}
                  rows={3}
                  placeholder="We appreciate you taking the time to share your experience."
                />
              </Field>
              <Field density="compact" data-invalid={invalid}>
                <FieldLabel htmlFor="thanks-label">
                  Link label (optional)
                </FieldLabel>
                <Input
                  {...field("label")}
                  placeholder="Back to our site"
                  aria-invalid={invalid}
                  aria-describedby="thanks-link-error"
                />
              </Field>
              <Field density="compact" data-invalid={invalid}>
                <FieldLabel htmlFor="thanks-url">Link URL (HTTPS)</FieldLabel>
                <Input
                  {...field("url")}
                  type="url"
                  placeholder="https://example.com"
                  aria-invalid={invalid}
                  aria-describedby="thanks-link-error"
                />
                <div className="field-message" id="thanks-link-error">
                  <FieldError>{invalid && error}</FieldError>
                </div>
              </Field>
            </FieldGroup>
            <div className="flex min-w-0 flex-col gap-3">
              <p className="font-mono text-label tracking-label text-muted-foreground uppercase">
                Preview
              </p>
              <div className="rounded-md border border-border bg-panel p-5">
                <ThankYouMessage
                  settings={settings}
                  projectName={project.name}
                  firstName="Ada"
                />
              </div>
            </div>
          </div>
        </CardContent>
        <CardFooter variant="muted">
          <div className="flex w-full flex-wrap justify-between gap-2">
            <Button
              type="button"
              variant="ghost"
              disabled={saving || (!draft && !project.thankYou)}
              onClick={() => setDraft(defaults)}
            >
              Reset to default
            </Button>
            <Button
              type="submit"
              className="min-w-30"
              disabled={saving || !draft}
            >
              {saving ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </CardFooter>
      </Card>
    </form>
  )
}
