"use client";

import { ProjectNameFields } from "@/components/project-name-fields";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FieldGroup } from "@/components/ui/field";
import { useCreateProjectForm } from "@/hooks/use-create-project-form";

/** Create another project from the sidebar switcher. Mount only while open so it starts fresh. */
export function CreateProjectDialog({ onOpenChange }: { onOpenChange: (open: boolean) => void }) {
  const { form, slug, status, onSubmit, canSubmit } = useCreateProjectForm(() => {
    onOpenChange(false);
  });

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 overflow-hidden p-0">
        <DialogHeader className="gap-1.5 p-6 pb-5">
          <DialogTitle className="font-display text-[17px] font-normal tracking-[-0.01em]">
            New project
          </DialogTitle>
          <DialogDescription className="text-[13px]">
            The project URL becomes your collection link. You can rename the project later; the link
            stays the same.
          </DialogDescription>
        </DialogHeader>
        <form
          id="create-project-form"
          onSubmit={(event) => {
            void form.handleSubmit(onSubmit)(event);
          }}
        >
          <FieldGroup className="px-6 pb-6">
            <ProjectNameFields
              control={form.control}
              idPrefix="create-project"
              slug={slug}
              status={status}
            />
          </FieldGroup>
          <DialogFooter className="border-t border-border bg-muted/30 px-6 py-4">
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
  );
}
