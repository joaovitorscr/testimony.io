"use client"

import { ProjectNameFields } from "@/components/project-name-fields"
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
import { FieldGroup } from "@/components/ui/field"
import { useCreateProjectForm } from "@/hooks/use-create-project-form"

/** Create another project from the sidebar switcher. Mount only while open so it starts fresh. */
export function CreateProjectDialog({
  onOpenChange,
}: {
  onOpenChange: (open: boolean) => void
}) {
  const { form, slug, status, onSubmit, canSubmit } = useCreateProjectForm(
    () => {
      onOpenChange(false)
    }
  )

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent flush>
        <DialogHeader flush>
          <DialogTitle>New project</DialogTitle>
          <DialogDescription>
            The project URL becomes your collection link. You can rename the
            project later; the link stays the same.
          </DialogDescription>
        </DialogHeader>
        <form
          id="create-project-form"
          onSubmit={(event) => {
            void form.handleSubmit(onSubmit)(event)
          }}
        >
          <div className="px-6 pb-6">
            <FieldGroup>
              <ProjectNameFields
                control={form.control}
                idPrefix="create-project"
                slug={slug}
                status={status}
              />
            </FieldGroup>
          </div>
          <DialogFooter variant="muted">
            <DialogClose asChild>
              <Button type="button" variant="ghost">
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" disabled={!canSubmit}>
              {form.formState.isSubmitting ? "Creating..." : "Create project"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
