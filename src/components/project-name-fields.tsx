"use client"

import { type Control, Controller } from "react-hook-form"

import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import { Spinner } from "@/components/ui/spinner"
import type { SlugStatus } from "@/hooks/use-slug-availability"

type NameFieldProps = {
  control: Control<{ name: string }>
  idPrefix: string
}

export function ProjectNameField({
  control,
  idPrefix,
  checking,
}: NameFieldProps & { checking?: boolean }) {
  return (
    <Controller
      control={control}
      name="name"
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={`${idPrefix}-name`}>Project name</FieldLabel>
          <InputGroup>
            <InputGroupInput
              {...field}
              autoComplete="off"
              id={`${idPrefix}-name`}
              placeholder="My Awesome Project"
              required
              aria-describedby={`${idPrefix}-name-error`}
              aria-invalid={fieldState.invalid}
            />
            {checking && (
              <InputGroupAddon align="inline-end">
                <Spinner />
              </InputGroupAddon>
            )}
          </InputGroup>
          <div className="field-message" id={`${idPrefix}-name-error`}>
            <FieldError errors={[fieldState.error]} />
          </div>
        </Field>
      )}
    />
  )
}

/** New projects derive their collection slug from the name. */
export function ProjectNameFields({
  control,
  idPrefix,
  slug,
  status,
}: NameFieldProps & {
  slug: string
  status: SlugStatus
}) {
  const invalidSlug = status === "invalid" || status === "taken"
  return (
    <>
      <ProjectNameField
        control={control}
        idPrefix={idPrefix}
        checking={status === "checking"}
      />
      <Field data-invalid={invalidSlug}>
        <FieldLabel htmlFor={`${idPrefix}-slug`}>Project URL</FieldLabel>
        <Input
          disabled
          id={`${idPrefix}-slug`}
          value={slug}
          placeholder="my-awesome-project"
          tone="muted"
          mono
          aria-describedby={`${idPrefix}-slug-error`}
          aria-invalid={invalidSlug}
        />
        <div className="field-message" id={`${idPrefix}-slug-error`}>
          {status === "invalid" && (
            <FieldError>Use 3 or more letters (a–z) or digits.</FieldError>
          )}
          {status === "taken" && (
            <FieldError>This project URL is already taken</FieldError>
          )}
        </div>
      </Field>
    </>
  )
}
