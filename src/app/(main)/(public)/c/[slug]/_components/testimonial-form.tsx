"use client"

import { api } from "@convex/_generated/api"
import { COLLECT_LIMITS } from "@convex/lib/collect"
import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { ConvexError } from "convex/values"
import { CheckIcon, StarIcon } from "lucide-react"
import { useState } from "react"
import { Controller, useForm } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"

import { CollectionBrand } from "@/components/collection-brand"
import { ThankYouMessage } from "@/components/thank-you-message"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { formatCharacterCount, getInitials } from "@/lib/format"
import { cn } from "@/lib/utils"

import { AvatarPicker } from "./avatar-picker"
import { RatingField } from "./rating-field"
import { uploadAvatar } from "./upload-avatar"
import { VideoPicker, type VideoChoice } from "./video-picker"

const { name, detail, text } = COLLECT_LIMITS

const testimonialSchema = z.object({
  text: z
    .string()
    .trim()
    .min(text.min, `Use at least ${text.min} characters.`)
    .max(text.max, `Please keep it under ${text.max} characters`),
  rating: z.number().int().min(0).max(5),
  customerName: z.string().trim().min(1, "Your name is required").max(name.max),
  customerTitle: z.string().trim().max(detail.max),
  customerCompany: z.string().trim().max(detail.max),
  honeypot: z.string(),
})

type Values = z.infer<typeof testimonialSchema>
type Receipt = {
  values: Values
  settings: FunctionReturnType<typeof api.collect.submit>
}
type Control = ReturnType<typeof useForm<Values>>["control"]

const optional = (value: string) => (value === "" ? undefined : value)

/** Confirmation card with a preview of what was sent. */
function ThankYou({
  values,
  settings,
  avatar,
  projectName,
}: Receipt & {
  avatar: string
  projectName: string
}) {
  const role = [values.customerTitle, values.customerCompany]
    .filter(Boolean)
    .join(", ")

  return (
    <output className="flex flex-col gap-6 rounded-md border border-border/80 bg-card p-6 [overflow-wrap:anywhere] sm:p-8">
      <div className="flex items-center justify-between gap-4">
        <div
          className="flex size-10 items-center justify-center rounded-md border border-success-border bg-success-surface text-success"
          aria-hidden="true"
        >
          <CheckIcon className="size-5" />
        </div>
        <Badge variant="mint">Received</Badge>
      </div>
      <ThankYouMessage
        settings={settings}
        projectName={projectName}
        firstName={values.customerName.split(/\s+/u)[0]}
      />
      <figure className="flex flex-col gap-3 rounded-md border border-border bg-panel p-4">
        {values.rating > 0 && (
          <div className="flex gap-0.5">
            <span className="sr-only">{values.rating} out of 5</span>
            {[1, 2, 3, 4, 5].map((star) => (
              <StarIcon
                key={star}
                aria-hidden="true"
                className={cn(
                  "size-3.5",
                  star <= values.rating
                    ? "fill-warning text-warning"
                    : "text-muted-foreground/35"
                )}
              />
            ))}
          </div>
        )}
        <blockquote
          dir="auto"
          className="line-clamp-5 font-serif text-xl leading-snug text-pretty"
        >
          &ldquo;{values.text}&rdquo;
        </blockquote>
        <figcaption className="flex items-center gap-2.5">
          <Avatar bordered className="size-7">
            <AvatarImage src={avatar || undefined} alt="" />
            <AvatarFallback variant="muted">
              {getInitials(values.customerName, 1)}
            </AvatarFallback>
          </Avatar>
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-compact font-medium">
              {values.customerName}
            </span>
            {role !== "" && (
              <span className="truncate text-xs text-muted-foreground">
                {role}
              </span>
            )}
          </div>
        </figcaption>
      </figure>
    </output>
  )
}

function GuidedQuestions({ questions }: { questions: string[] }) {
  return (
    <div
      id="guided-questions"
      className="text-sm/relaxed text-muted-foreground"
    >
      <p>Ideas to get you started (optional)</p>
      <ul className="list-disc ps-5">
        {questions.map((question) => (
          <li key={question} dir="auto">
            {question}
          </li>
        ))}
      </ul>
    </div>
  )
}

function TextField({
  control,
  guidedQuestions,
}: {
  control: Control
  guidedQuestions?: string[]
}) {
  return (
    <Controller
      name="text"
      control={control}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <div className="flex items-baseline justify-between gap-4">
            <FieldLabel htmlFor="text">Your testimonial</FieldLabel>
            <span
              className={cn(
                "font-mono text-xs whitespace-pre tabular-nums",
                field.value.length >= text.max
                  ? "text-warning"
                  : "text-muted-foreground"
              )}
            >
              {formatCharacterCount(field.value.length, text.max)}
            </span>
          </div>
          {guidedQuestions && <GuidedQuestions questions={guidedQuestions} />}
          <Textarea
            {...field}
            id="text"
            rows={5}
            maxLength={text.max}
            aria-describedby={
              guidedQuestions ? "guided-questions text-error" : "text-error"
            }
            aria-invalid={fieldState.invalid}
            placeholder={
              guidedQuestions
                ? "Share your experience in your own words."
                : "What did it help you do? What would you tell a friend?"
            }
            className="min-h-32"
          />
          <div className="field-message" id={`${field.name}-error`}>
            <FieldError errors={[fieldState.error]} />
          </div>
        </Field>
      )}
    />
  )
}

function DetailField({
  control,
  fieldName,
  label,
  placeholder,
}: {
  control: Control
  fieldName: "customerName" | "customerTitle" | "customerCompany"
  label: string
  placeholder: string
}) {
  return (
    <Controller
      name={fieldName}
      control={control}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={fieldName}>{label}</FieldLabel>
          <Input
            {...field}
            id={fieldName}
            autoComplete={
              {
                customerName: "name",
                customerCompany: "organization",
                customerTitle: "organization-title",
              }[fieldName]
            }
            enterKeyHint={fieldName === "customerCompany" ? "done" : "next"}
            maxLength={fieldName === "customerName" ? name.max : detail.max}
            aria-describedby={`${field.name}-error`}
            aria-invalid={fieldState.invalid}
            placeholder={placeholder}
          />
          <div className="field-message" id={`${field.name}-error`}>
            <FieldError errors={[fieldState.error]} />
          </div>
        </Field>
      )}
    />
  )
}

/** The public testimonial form: rating and words first, then who you are. */
export function TestimonialForm({
  slug,
  projectName,
  logoUrl,
  allowVideo,
  prompt,
  guidedQuestions,
}: {
  slug: string
  projectName: string
  logoUrl?: string | null
  allowVideo?: boolean
  prompt: string
  guidedQuestions?: string[]
}) {
  const submitTestimonial = useMutation(api.collect.submit)
  const generateAvatarUploadUrl = useMutation(
    api.collect.generateAvatarUploadUrl
  )
  const [submitted, setSubmitted] = useState<Receipt | null>(null)
  const [video, setVideo] = useState<VideoChoice>(null)
  const [avatarDataUrl, setAvatarDataUrl] = useState("")

  const form = useForm<Values>({
    resolver: zodResolver(testimonialSchema),
    defaultValues: {
      text: "",
      rating: 0,
      customerName: "",
      customerTitle: "",
      customerCompany: "",
      honeypot: "",
    },
  })

  const onSubmit = async (values: Values) => {
    if (video && (video === "busy" || !video.permission)) return
    try {
      const avatarStorageId =
        avatarDataUrl === ""
          ? undefined
          : await uploadAvatar(
              await generateAvatarUploadUrl({ slug }),
              avatarDataUrl
            )
      const settings = await submitTestimonial({
        slug,
        text: values.text,
        rating: values.rating === 0 ? undefined : values.rating,
        customerName: values.customerName,
        customerTitle: optional(values.customerTitle),
        customerCompany: optional(values.customerCompany),
        avatarStorageId,
        video: video
          ? {
              bytes: await video.file.arrayBuffer(),
              type: video.file.type,
              permission: true,
            }
          : undefined,
        honeypot: optional(values.honeypot),
      })
      setVideo(null)
      setSubmitted({ values, settings })
    } catch (error) {
      toast.error(
        error instanceof ConvexError
          ? String(error.data)
          : "Your testimonial couldn't be sent. Please try again."
      )
    }
  }

  if (submitted !== null) {
    return (
      <ThankYou
        {...submitted}
        avatar={avatarDataUrl}
        projectName={projectName}
      />
    )
  }

  return (
    <div className="overflow-hidden rounded-md border border-border/80 bg-card [overflow-wrap:anywhere]">
      <header className="flex flex-col gap-1.5 border-b border-border px-6 py-6 sm:px-8">
        <CollectionBrand name={projectName} logoUrl={logoUrl} />
        <h1
          dir="auto"
          className="font-display text-title leading-title font-normal tracking-headline text-balance"
        >
          {prompt}
        </h1>
        <p className="text-sm/relaxed text-muted-foreground">
          A few honest sentences are perfect. It takes about a minute.
        </p>
      </header>

      <form
        noValidate
        onSubmit={(event) => {
          void form.handleSubmit(onSubmit)(event)
        }}
      >
        <div className="px-6 py-6 sm:px-8">
          <FieldGroup density="relaxed">
            <Controller
              name="rating"
              control={form.control}
              render={({ field }) => (
                <RatingField
                  value={field.value}
                  onChange={(value) => {
                    field.onChange(value)
                  }}
                />
              )}
            />
            <TextField
              control={form.control}
              guidedQuestions={guidedQuestions}
            />
            {allowVideo && (
              <VideoPicker
                value={video}
                onChange={setVideo}
                projectName={projectName}
                disabled={form.formState.isSubmitting}
              />
            )}
          </FieldGroup>
        </div>

        <div className="border-t border-border px-6 py-6 sm:px-8">
          <FieldGroup>
            <h2 className="font-mono text-label font-medium tracking-label text-muted-foreground uppercase">
              About you
            </h2>
            <DetailField
              control={form.control}
              fieldName="customerName"
              label="Your name"
              placeholder="Ada Lovelace"
            />
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-4">
              <DetailField
                control={form.control}
                fieldName="customerTitle"
                label="Role (optional)"
                placeholder="Founder"
              />
              <DetailField
                control={form.control}
                fieldName="customerCompany"
                label="Company (optional)"
                placeholder="Acme Inc."
              />
            </div>
            <AvatarPicker value={avatarDataUrl} onChange={setAvatarDataUrl} />
            <input
              {...form.register("honeypot")}
              type="text"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              className="absolute -left-[9999px] size-px opacity-0"
            />
          </FieldGroup>
        </div>

        <div className="flex flex-col gap-3 border-t border-border bg-muted/30 px-6 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p className="text-xs/relaxed text-muted-foreground sm:max-w-64">
            By sending, you let {projectName} show your words, name, and details
            on their website.
          </p>
          <Button
            data-collection-submit=""
            type="submit"
            disabled={
              form.formState.isSubmitting ||
              video === "busy" ||
              (video !== null && !video.permission)
            }
          >
            <span className="grid">
              <span
                className={cn(
                  "col-start-1 row-start-1",
                  form.formState.isSubmitting && "invisible"
                )}
              >
                Send testimonial
              </span>
              {form.formState.isSubmitting && (
                <span className="col-start-1 row-start-1">Sending...</span>
              )}
            </span>
          </Button>
        </div>
      </form>
    </div>
  )
}
