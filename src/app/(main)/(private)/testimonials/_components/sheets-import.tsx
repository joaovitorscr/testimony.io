import { api } from "@convex/_generated/api"
import { MAX_IMPORT_ROWS } from "@convex/lib/collect"
import { useAction, useMutation, useQuery } from "convex/react"
import { ConvexError } from "convex/values"
import { useState } from "react"

import { useProject } from "@/components/project-context"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { DialogFooter } from "@/components/ui/dialog"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"

function localTime(at: number) {
  return new Date(at).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  })
}

export function SheetsImport() {
  const { project } = useProject()
  const args = { projectId: project._id }
  const source = useQuery(api.sheets.settings, args)
  const preview = useAction(api.sheetFeed.preview)
  const enable = useMutation(api.sheets.enable)
  const disable = useMutation(api.sheets.disable)
  const sync = useMutation(api.sheets.syncNow)
  const [link, setLink] = useState<string>()
  const [count, setCount] = useState<number>()
  const [permission, setPermission] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const url = link ?? source?.url ?? ""
  const last = source?.lastResult

  async function run(task: () => Promise<unknown>) {
    setBusy(true)
    setError("")
    try {
      await task()
    } catch (cause) {
      setError(
        cause instanceof ConvexError
          ? String(cause.data)
          : "Couldn’t update sync. Try again."
      )
    } finally {
      setBusy(false)
    }
  }

  function reset(value?: string) {
    setLink(value)
    setCount(undefined)
    setPermission(false)
    setError("")
  }

  if (source === undefined)
    return <p className="px-6 pb-5 text-sm">Loading sync settings…</p>

  return (
    <>
      <div className="px-6 pb-5">
        <FieldGroup density="compact">
          {source?.enabled ? (
            <Field density="compact">
              <FieldLabel htmlFor="sheet-link">Hourly sync is on</FieldLabel>
              <Input id="sheet-link" readOnly value={source.url} />
              <FieldDescription>
                New and edited rows go to Pending. Existing testimonials stay
                unchanged. Disable sync to change sheets. To remove public
                access, stop publishing in Google Sheets.
              </FieldDescription>
            </Field>
          ) : (
            <Field density="compact" data-invalid={!!error}>
              <FieldLabel htmlFor="sheet-link">Published CSV link</FieldLabel>
              <FieldDescription id="sheet-instructions">
                Use a dedicated tab with up to {MAX_IMPORT_ROWS} rows (2 MiB
                max). Anyone on the web can read every published cell, including
                names and future edits. Leave out private notes and emails.
              </FieldDescription>
              <FieldDescription>
                In Google Sheets, go to{" "}
                <a
                  href="https://support.google.com/docs/answer/183965"
                  target="_blank"
                  rel="noreferrer"
                >
                  File → Share → Publish to web
                </a>
                . Choose only that tab and CSV, click Publish, then copy the
                link. Keep automatic republishing on.
              </FieldDescription>
              <Input
                id="sheet-link"
                type="url"
                autoComplete="off"
                placeholder="https://docs.google.com/spreadsheets/d/e/…"
                value={url}
                disabled={busy}
                aria-invalid={!!error}
                aria-describedby="sheet-instructions sheet-result"
                onChange={(event) => reset(event.target.value)}
              />
              <FieldDescription>
                Enable sync to import now and every hour. New and edited rows go
                to Pending. Repeats are skipped.
              </FieldDescription>
            </Field>
          )}
          <div
            id="sheet-result"
            aria-live="polite"
            className="flex min-h-5 flex-col gap-1 text-sm"
          >
            <FieldError>{error}</FieldError>
            {count !== undefined && !source?.enabled && (
              <p>
                {count} valid {count === 1 ? "row" : "rows"} found.
              </p>
            )}
            {last && (source?.enabled || link === undefined) && (
              <>
                <p>Last sync · {localTime(last.at)}</p>
                {"error" in last.outcome ? (
                  <FieldError>{last.outcome.error}</FieldError>
                ) : (
                  <FieldDescription>
                    {last.outcome.added} added to Pending ·{" "}
                    {last.outcome.skipped} skipped
                  </FieldDescription>
                )}
              </>
            )}
            {source?.nextSyncAt && (
              <p>Next sync · {localTime(source.nextSyncAt)}</p>
            )}
            {source?.syncing && <p>Syncing now…</p>}
            {source && !source.enabled && link === undefined && (
              <p>
                Sync is off. To remove public access, stop publishing in Google
                Sheets.
              </p>
            )}
          </div>
          {!source?.enabled && (
            <Field orientation="horizontal">
              <Checkbox
                id="sheet-permission"
                checked={permission}
                disabled={busy || !count}
                onCheckedChange={(value) => setPermission(value === true)}
              />
              <FieldLabel
                htmlFor="sheet-permission"
                className="pointer-coarse:min-h-11"
              >
                I have permission to publish these quotes and customer details.
                I’ll only add new rows with permission.
              </FieldLabel>
            </Field>
          )}
        </FieldGroup>
      </div>
      <DialogFooter variant="muted">
        {source?.enabled ? (
          <>
            <Button
              variant="ghost"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  await disable(args)
                  reset()
                })
              }
            >
              Disable sync
            </Button>
            <Button
              disabled={busy || source.syncing}
              onClick={() => void run(() => sync(args))}
            >
              Sync now
            </Button>
          </>
        ) : (
          <>
            <Button
              variant="outline"
              disabled={busy || !url.trim()}
              onClick={() =>
                void run(async () => {
                  reset(url)
                  setCount(await preview({ ...args, url }))
                })
              }
            >
              {busy && !count ? "Checking…" : "Check sheet"}
            </Button>
            <Button
              disabled={busy || !permission || !count}
              onClick={() =>
                void run(async () => {
                  await enable({
                    ...args,
                    url,
                    permissionConfirmed: permission,
                  })
                  reset()
                })
              }
            >
              Enable sync
            </Button>
          </>
        )}
      </DialogFooter>
    </>
  )
}
