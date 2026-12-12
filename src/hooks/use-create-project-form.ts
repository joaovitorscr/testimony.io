"use client"

import { api } from "@convex/_generated/api"
import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation } from "convex/react"
import { ConvexError } from "convex/values"
import { useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"

import { useSlugAvailability } from "@/hooks/use-slug-availability"
import { type ProjectNameValues, projectNameSchema } from "@/lib/project-schema"

/** Shared form state and submission handler for creating a new project. */
export function useCreateProjectForm(onCreated?: (slug: string) => void) {
  const createProject = useMutation(api.projects.create)
  const form = useForm<ProjectNameValues>({
    resolver: zodResolver(projectNameSchema),
    mode: "onChange",
    defaultValues: { name: "" },
  })
  const name = useWatch({ control: form.control, name: "name" })
  const { slug, status } = useSlugAvailability(name)

  const onSubmit = async (values: ProjectNameValues) => {
    try {
      await createProject({ name: values.name, slug })
      toast.success("Project created")
      onCreated?.(slug)
    } catch (error) {
      toast.error(
        error instanceof ConvexError
          ? String(error.data)
          : "Failed to create project"
      )
    }
  }

  const canSubmit =
    !form.formState.isSubmitting &&
    form.formState.isValid &&
    status === "available"

  return { form, name, slug, status, onSubmit, canSubmit }
}
