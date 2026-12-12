import { api } from "@convex/_generated/api"
import type { Doc, Id } from "@convex/_generated/dataModel"
import { useMutation, useQuery } from "convex/react"
import { ConvexError } from "convex/values"
import { useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter } from "@/components/ui/card"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { useCopy } from "@/hooks/use-copy"

function deliveryResult(last: Doc<"webhooks">["lastAttempt"]) {
  if (!last) return "No delivery attempts yet."
  const { status, attempt, at, type, retrying } = last
  const result =
    status === "blocked"
      ? "Destination blocked"
      : status === "network"
        ? "Connection failed"
        : status >= 200 && status < 300
          ? `Delivered (HTTP ${status})`
          : `Failed (HTTP ${status})`
  return `${result} · ${type} · Attempt ${attempt} · ${new Date(at).toLocaleString()}${retrying ? " · Retry scheduled" : ""}`
}

export function WebhookSettings({ projectId }: { projectId: Id<"projects"> }) {
  const settings = useQuery(api.webhooks.settings, { projectId })
  const configure = useMutation(api.webhooks.configure)
  const [draft, setDraft] = useState<string>()
  const [saving, setSaving] = useState(false)
  const { copy } = useCopy()
  if (settings === undefined) return null
  const saved = settings?.url ?? ""
  const url = draft ?? saved
  const changed = url.trim() !== saved
  const removing = settings && !url.trim()

  async function save() {
    if (!changed || saving) return
    setSaving(true)
    try {
      await configure({ projectId, url: url.trim() || null })
      setDraft(undefined)
      toast.success(removing ? "Webhook removed" : "Webhook saved")
    } catch (error) {
      toast.error(
        error instanceof ConvexError
          ? String(error.data)
          : "Couldn't save the webhook"
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      <Card variant="flush">
        <CardContent variant="compact">
          <FieldGroup density="compact">
            <Field>
              <FieldLabel htmlFor="webhook-url" size="lead">
                Webhook URL
              </FieldLabel>
              <FieldDescription id="webhook-description">
                Send a signed event when someone submits a public form or your
                team approves or unpublishes a testimonial. Only approvals
                include the quote and name.
              </FieldDescription>
              <Input
                id="webhook-url"
                type="url"
                placeholder="https://example.com/webhooks/testimony"
                autoComplete="off"
                spellCheck={false}
                aria-describedby="webhook-description"
                value={url}
                maxLength={2048}
                disabled={saving}
                onChange={(event) => setDraft(event.target.value)}
              />
              {settings && (
                <FieldDescription>
                  {removing
                    ? "Removing the webhook deletes its signing secret."
                    : changed
                      ? "Saving a new URL creates a new signing secret."
                      : "Clear the URL to remove this webhook."}
                </FieldDescription>
              )}
            </Field>
            {settings && (
              <FieldDescription>
                <output>{deliveryResult(settings.lastAttempt)}</output>
              </FieldDescription>
            )}
          </FieldGroup>
        </CardContent>
        <CardFooter variant="muted">
          <div className="flex w-full flex-wrap justify-end gap-2">
            {settings && !changed && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="mr-auto"
                onClick={() =>
                  void copy(settings.secret, "Signing secret copied")
                }
              >
                Copy signing secret
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={!changed || saving}
              onClick={() => setDraft(undefined)}
            >
              Reset
            </Button>
            <Button
              type="submit"
              size="sm"
              variant={removing ? "destructive" : "default"}
              disabled={!changed || saving}
            >
              {saving
                ? "Saving..."
                : removing
                  ? "Remove webhook"
                  : "Save webhook"}
            </Button>
          </div>
        </CardFooter>
      </Card>
    </form>
  )
}
