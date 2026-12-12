"use client"

import { api } from "@convex/_generated/api"
import {
  COLLECT_LIMITS,
  DEFAULT_GUIDED_QUESTIONS,
  guidedQuestionsError,
} from "@convex/lib/collect"
import { useMutation } from "convex/react"
import { useState, useTransition } from "react"
import { toast } from "sonner"

import { useProject } from "@/components/project-context"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"

const starters = DEFAULT_GUIDED_QUESTIONS.join("\n")
const { count, max } = COLLECT_LIMITS.guidedQuestions

export function GuidedQuestionsEditor() {
  const { project } = useProject()
  const save = useMutation(api.projects.setGuidedQuestions)
  const [saving, startSaving] = useTransition()
  const [draft, setDraft] = useState<{ enabled: boolean; text: string }>()
  const saved = project.guidedQuestions?.join("\n")
  const enabled = draft?.enabled ?? saved !== undefined
  const text = draft?.text ?? saved ?? starters
  const questions = text.trimEnd().split("\n")
  const error = enabled ? guidedQuestionsError(questions) : undefined
  const changed = (enabled ? text : undefined) !== saved

  function saveQuestions() {
    startSaving(async () => {
      try {
        await save({
          projectId: project._id,
          questions: enabled ? questions : null,
        })
        setDraft(undefined)
        toast.success("Guided questions saved")
      } catch {
        toast.error("Couldn’t save guided questions. Please try again.")
      }
    })
  }

  return (
    <FieldGroup density="compact">
      <Field orientation="horizontal" density="wide">
        <FieldContent>
          <FieldLabel htmlFor="guided" size="lead">
            Guided questions
          </FieldLabel>
          <FieldDescription id="guided-help">
            Show optional prompts above the testimonial box. Customers still
            write one answer.
          </FieldDescription>
        </FieldContent>
        <Switch
          id="guided"
          checked={enabled}
          aria-describedby="guided-help"
          disabled={saving}
          onCheckedChange={(checked) => setDraft({ enabled: checked, text })}
        />
      </Field>
      {enabled && (
        <Field density="compact" data-invalid={Boolean(error)}>
          <FieldLabel htmlFor="questions">Questions</FieldLabel>
          <Textarea
            id="questions"
            value={text}
            rows={count}
            disabled={saving}
            aria-invalid={Boolean(error)}
            aria-describedby="questions-help"
            onChange={(event) =>
              setDraft({ enabled, text: event.target.value })
            }
          />
          <div id="questions-help">
            {error ? (
              <FieldError>{error}</FieldError>
            ) : (
              <FieldDescription>
                Up to {count} questions, one per line. Use at most {max}{" "}
                characters each.
              </FieldDescription>
            )}
          </div>
        </Field>
      )}
      {(enabled || changed) && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          {enabled ? (
            <Button
              type="button"
              variant="ghost-muted"
              size="sm"
              disabled={saving || text === starters}
              onClick={() => setDraft({ enabled, text: starters })}
            >
              Reset to defaults
            </Button>
          ) : (
            <FieldDescription>
              Saving will remove your questions.
            </FieldDescription>
          )}
          <Button
            type="button"
            size="sm"
            disabled={saving || !changed || Boolean(error)}
            onClick={saveQuestions}
          >
            {saving ? "Saving…" : "Save questions"}
          </Button>
        </div>
      )}
    </FieldGroup>
  )
}
