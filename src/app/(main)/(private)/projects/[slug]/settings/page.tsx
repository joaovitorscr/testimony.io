"use client"

import { api } from "@convex/_generated/api"
import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation, useQuery } from "convex/react"
import { ConvexError } from "convex/values"
import { useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"

import { PageHeading } from "@/components/page-heading"
import { useProject } from "@/components/project-context"
import { ProjectNameField } from "@/components/project-name-fields"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter } from "@/components/ui/card"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { env } from "@/env"
import { type ProjectNameValues, projectNameSchema } from "@/lib/project-schema"

import { DomainSettings } from "./domain-settings"
import { WebhookSettings } from "./webhook-settings"

export default function ProjectSettingsPage() {
  const { project, basePath } = useProject()
  const isOwner = project.role === "owner"
  const renameProject = useMutation(api.projects.rename)

  const form = useForm<ProjectNameValues>({
    resolver: zodResolver(projectNameSchema),
    mode: "onChange",
    values: { name: project.name },
    disabled: !isOwner,
  })

  const name = useWatch({ control: form.control, name: "name" })
  const changed = name.trim() !== project.name

  const onSubmit = async (values: ProjectNameValues) => {
    if (!isOwner || !changed) return
    try {
      await renameProject({ projectId: project._id, name: values.name })
      form.reset(values)
      toast.success("Project renamed")
    } catch (error) {
      toast.error(
        error instanceof ConvexError
          ? String(error.data)
          : "Couldn't rename the project"
      )
    }
  }

  const { isDirty, isSubmitting, isValid } = form.formState

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 py-6 lg:px-10">
        <PageHeading
          title="Project settings"
          description={
            isOwner
              ? "Renaming your project keeps your workspace and collection links the same."
              : "Only the project owner can rename this project."
          }
        />
        <form
          onSubmit={(event) => {
            void form.handleSubmit(onSubmit)(event)
          }}
        >
          <Card variant="flush">
            <CardContent variant="compact">
              <FieldGroup>
                <ProjectNameField
                  control={form.control}
                  idPrefix="update-project"
                />
                <Field>
                  <FieldLabel htmlFor="workspace-url">Workspace URL</FieldLabel>
                  <Input
                    id="workspace-url"
                    value={new URL(basePath, env.NEXT_PUBLIC_APP_URL).href}
                    readOnly
                    tone="muted"
                    mono
                    onFocus={(event) => event.target.select()}
                  />
                </Field>
              </FieldGroup>
            </CardContent>
            {isOwner && (
              <CardFooter variant="muted">
                <div className="flex w-full flex-wrap justify-end gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={!isDirty || isSubmitting}
                    onClick={() => form.reset()}
                  >
                    Reset
                  </Button>
                  <Button
                    className="min-w-28"
                    type="submit"
                    size="sm"
                    disabled={!changed || isSubmitting || !isValid}
                  >
                    {isSubmitting ? "Saving..." : "Save changes"}
                  </Button>
                </div>
              </CardFooter>
            )}
          </Card>
        </form>
        {isOwner && <SubmissionEmails />}
        {isOwner && (
          <DomainSettings key={project._id} projectId={project._id} />
        )}
        {isOwner && (
          <WebhookSettings key={project._id} projectId={project._id} />
        )}
      </div>
    </div>
  )
}

function SubmissionEmails() {
  const { project } = useProject()
  const settings = useQuery(api.submissionEmails.settings, {
    projectId: project._id,
  })
  const setEnabled = useMutation(
    api.submissionEmails.setEnabled
  ).withOptimisticUpdate((store, { projectId, enabled }) => {
    const query = api.submissionEmails.settings
    const current = store.getQuery(query, { projectId })
    if (current) store.setQuery(query, { projectId }, { ...current, enabled })
  })
  if (!settings) return null

  return (
    <Card>
      <CardContent>
        <Field orientation="horizontal" density="wide">
          <FieldContent>
            <FieldLabel htmlFor="submission-emails" size="lead">
              New testimonial emails
            </FieldLabel>
            <FieldDescription
              id="submission-emails-description"
              className="[overflow-wrap:anywhere]"
            >
              Email {settings.email} when someone submits a testimonial for this
              project.
            </FieldDescription>
          </FieldContent>
          <Switch
            id="submission-emails"
            aria-describedby="submission-emails-description"
            checked={settings.enabled}
            onCheckedChange={async (enabled) => {
              try {
                await setEnabled({ projectId: project._id, enabled })
              } catch {
                toast.error("Couldn't save your email preference")
              }
            }}
          />
        </Field>
      </CardContent>
    </Card>
  )
}
