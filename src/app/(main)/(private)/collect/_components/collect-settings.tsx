"use client"

import { api } from "@convex/_generated/api"
import { COLLECT_LIMITS, DEFAULT_PROMPT } from "@convex/lib/collect"
import { useMutation } from "convex/react"
import { CodeXmlIcon } from "lucide-react"
import { useEffect, useOptimistic, useState, useTransition } from "react"
import { toast } from "sonner"
import { useDebouncedCallback } from "use-debounce"

import { BrandingSettings } from "@/app/(main)/(private)/collect/_components/branding-settings"
import { CodeBlock } from "@/components/code-block"
import { CollectionLink } from "@/components/collection-link"
import { useProject } from "@/components/project-context"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
} from "@/components/ui/field"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { env } from "@/env"
import { collectionEmbedSnippet } from "@/lib/collection-url"
import { formatCharacterCount } from "@/lib/format"

import { GuidedQuestionsEditor } from "./guided-questions-editor"

/** The collection link, whether it accepts testimonials, and the question it asks. */
export function CollectSettings() {
  const { project } = useProject()
  return <CollectForm key={project._id} />
}

function CollectForm() {
  const { project } = useProject()
  const updateCollection = useMutation(api.projects.updateCollection)
  const [prompt, setPrompt] = useState(project.prompt ?? "")
  const [isCollecting, setCollecting] = useOptimistic(project.isCollecting)
  const [allowVideo, setAllowVideo] = useOptimistic(project.allowVideo ?? false)
  const [savingVideo, startSavingVideo] = useTransition()
  const [savingCollection, startSaving] = useTransition()

  const save = async (
    change:
      | { isCollecting: boolean }
      | { allowVideo: boolean }
      | { prompt: string }
  ) => {
    try {
      await updateCollection({ projectId: project._id, ...change })
    } catch {
      toast.error("Couldn't save your collection settings")
    }
  }
  const savePrompt = useDebouncedCallback((value: string) => {
    void save({ prompt: value })
  }, 600)

  useEffect(
    () => () => {
      savePrompt.flush()
    },
    [savePrompt]
  )

  return (
    <div className="flex flex-col gap-5">
      <Card>
        <CardHeader>
          <CardTitle>Collection link</CardTitle>
          <CardDescription>
            Anyone with the link can send a testimonial. Nothing is public until
            you approve it.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Collapsible>
            <div className="flex flex-wrap items-center gap-3">
              <div className="max-w-xl min-w-0 flex-[1_1_18rem]">
                <CollectionLink />
              </div>
              <CollapsibleTrigger asChild>
                <Button type="button" variant="outline">
                  <CodeXmlIcon data-icon="inline-start" />
                  Embed form
                </Button>
              </CollapsibleTrigger>
            </div>
            <CollapsibleContent>
              <div className="flex flex-col gap-3 pt-4">
                <CardDescription>
                  Paste this HTML where you want the form to appear. The script
                  adjusts the height as people fill it out.
                </CardDescription>
                <CodeBlock
                  code={collectionEmbedSnippet(
                    env.NEXT_PUBLIC_APP_URL,
                    project.slug,
                    project.allowVideo
                  )}
                  label="form embed code"
                  filename="index.html"
                />
              </div>
            </CollapsibleContent>
          </Collapsible>
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <Field orientation="horizontal" density="wide">
            <FieldContent>
              <div className="flex flex-wrap items-center gap-2">
                <FieldLabel htmlFor="is-collecting" size="lead">
                  Accept new testimonials
                </FieldLabel>
                <Badge
                  className="min-w-17"
                  variant={
                    !savingCollection && project.isCollecting
                      ? "mint"
                      : "secondary"
                  }
                >
                  {savingCollection
                    ? "Saving…"
                    : project.isCollecting
                      ? "Active"
                      : "Paused"}
                </Badge>
              </div>
              <FieldDescription>
                Turn this off to pause the form. Your widget keeps showing
                approved testimonials.
              </FieldDescription>
            </FieldContent>
            <Switch
              id="is-collecting"
              checked={isCollecting}
              aria-busy={savingCollection}
              onCheckedChange={(checked) => {
                startSaving(async () => {
                  setCollecting(checked)
                  await save({ isCollecting: checked })
                })
              }}
            />
          </Field>
        </CardContent>
        <Separator />
        <CardContent>
          <Field orientation="horizontal" density="wide">
            <FieldContent>
              <FieldLabel htmlFor="allow-video" size="lead">
                Video testimonials
              </FieldLabel>
              <FieldDescription>
                Let people record or upload a short video alongside their
                written testimonial.
                {allowVideo &&
                  " Replace existing form embeds with the new code to enable camera and microphone access."}
              </FieldDescription>
            </FieldContent>
            <Switch
              id="allow-video"
              checked={allowVideo}
              aria-busy={savingVideo}
              onCheckedChange={(checked) => {
                startSavingVideo(async () => {
                  setAllowVideo(checked)
                  await save({ allowVideo: checked })
                })
              }}
            />
          </Field>
        </CardContent>
      </Card>

      <BrandingSettings />

      <Card variant="flush">
        <CardHeader variant="compact">
          <CardTitle>
            <label htmlFor="collect-prompt">Question</label>
          </CardTitle>
          <CardDescription className="[overflow-wrap:anywhere]">
            The headline of your collection page. A specific question gets
            better answers, like &ldquo;What changed after you started using{" "}
            {project.name}?&rdquo;
          </CardDescription>
          <CardAction>
            <span className="font-mono text-xs whitespace-pre text-muted-foreground tabular-nums">
              {formatCharacterCount(prompt.length, COLLECT_LIMITS.prompt.max)}
            </span>
          </CardAction>
        </CardHeader>
        <CardContent variant="compact">
          <Field density="compact">
            <Textarea
              id="collect-prompt"
              aria-describedby="prompt-help"
              rows={2}
              value={prompt}
              maxLength={COLLECT_LIMITS.prompt.max}
              placeholder={DEFAULT_PROMPT}
              onChange={(event) => {
                setPrompt(event.target.value)
                savePrompt(event.target.value)
              }}
              onBlur={() => {
                savePrompt.flush()
              }}
            />
            <FieldDescription id="prompt-help">
              Saves as you type. Leave it empty to ask the default question.
            </FieldDescription>
          </Field>
        </CardContent>
        <Separator />
        <CardContent variant="compact" className="mt-5">
          <GuidedQuestionsEditor />
        </CardContent>
      </Card>
    </div>
  )
}
