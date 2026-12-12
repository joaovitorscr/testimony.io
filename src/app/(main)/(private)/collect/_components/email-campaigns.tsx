"use client"

import { api } from "@convex/_generated/api"
import {
  invitation,
  MAX_RECIPIENTS,
  recipientList,
} from "@convex/lib/campaigns"
import { useMutation, useQuery } from "convex/react"
import { ConvexError } from "convex/values"
import { useState, useTransition } from "react"
import { toast } from "sonner"

import { useProject } from "@/components/project-context"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"

export function EmailCampaigns() {
  const { project } = useProject()
  return project.role === "owner" ? <CampaignCard key={project._id} /> : null
}

function CampaignCard() {
  const { project } = useProject()
  const data = useQuery(api.campaigns.overview, { projectId: project._id })
  const cancel = useMutation(api.campaigns.cancel)
  const [canceling, startCancel] = useTransition()
  const campaign = data?.campaign
  const unavailable = !project.isCollecting
    ? "Collection is paused. Resume collection before sending requests."
    : !data?.link
      ? "Email campaigns are disabled. Ask your administrator to enable campaign mail."
      : null

  return (
    <Card>
      <CardHeader>
        <CardTitle>Email campaigns</CardTitle>
        <CardDescription>
          {data
            ? (unavailable ??
              "Invite customers to leave a testimonial using your collection link.")
            : "Checking email settings…"}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-wrap items-center justify-between gap-3">
          {campaign && (
            <div aria-live="polite" className="flex flex-col gap-1 text-sm">
              <p>
                {campaign.queued ? "Campaign" : "Last campaign"} ·{" "}
                {new Date(campaign.sendAt).toLocaleString()}
              </p>
              <p className="text-compact text-muted-foreground tabular-nums">
                {campaign.queued} queued · {campaign.accepted} accepted by
                Resend · {campaign.failed} failed · {campaign.skipped} opted out
                · {campaign.canceled} canceled
              </p>
            </div>
          )}
          {campaign?.queued ? (
            <Button
              variant="outline"
              disabled={canceling}
              onClick={() =>
                startCancel(async () => {
                  try {
                    await cancel({ id: campaign.id })
                  } catch {
                    toast.error("Couldn’t cancel queued emails")
                  }
                })
              }
            >
              {canceling ? "Canceling…" : "Cancel queued emails"}
            </Button>
          ) : data?.link && !unavailable ? (
            <CampaignDialog link={data.link} />
          ) : (
            <Button variant="outline" disabled>
              New campaign
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

function CampaignDialog({ link }: { link: string }) {
  const [open, setOpen] = useState(false)
  const [saving, startSaving] = useTransition()
  const { project } = useProject()
  const create = useMutation(api.campaigns.create)
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!saving) setOpen(next)
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline">New campaign</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <CampaignForm
          link={link}
          saving={saving}
          onSubmit={(args) => {
            startSaving(async () => {
              try {
                await create({ projectId: project._id, ...args })
                setOpen(false)
                toast.success(
                  args.sendAt ? "Campaign scheduled" : "Campaign queued"
                )
              } catch (cause) {
                toast.error(
                  cause instanceof ConvexError
                    ? String(cause.data)
                    : "Couldn’t queue the campaign"
                )
              }
            })
          }}
        />
      </DialogContent>
    </Dialog>
  )
}

function CampaignForm({
  link,
  saving,
  onSubmit,
}: {
  link: string
  saving: boolean
  onSubmit: (args: {
    recipients: string
    permissionConfirmed: boolean
    sendAt?: number
  }) => void
}) {
  const { project } = useProject()
  const [recipients, setRecipients] = useState("")
  const [permission, setPermission] = useState(false)
  const [later, setLater] = useState(false)
  const [date, setDate] = useState("")
  const { emails, duplicates, error } = recipientList(recipients)
  const invalid = Boolean(recipients && error)
  const preview = invitation(project.name, link, "[personal unsubscribe link]")

  function submit() {
    if (error || !permission || saving) return
    const sendAt = later ? new Date(date).getTime() : undefined
    if (sendAt !== undefined && !(sendAt > Date.now())) {
      toast.error("Choose a future date and time.")
      return
    }
    onSubmit({ recipients, permissionConfirmed: permission, sendAt })
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Request testimonials</DialogTitle>
        <DialogDescription>
          Each customer gets a separate email. We skip anyone who opted out of
          this project’s requests.
        </DialogDescription>
      </DialogHeader>
      <FieldGroup density="compact">
        <Field density="compact" data-invalid={invalid}>
          <FieldLabel htmlFor="campaign-list">Recipients</FieldLabel>
          <Textarea
            id="campaign-list"
            rows={3}
            className="max-h-36"
            value={recipients}
            disabled={saving}
            aria-invalid={invalid}
            aria-describedby="campaign-count"
            spellCheck={false}
            placeholder="alex@example.com, sam@example.com"
            onChange={(event) => {
              setRecipients(event.target.value)
              setPermission(false)
            }}
          />
          <div id="campaign-count" aria-live="polite">
            {invalid ? (
              <FieldError>{error}</FieldError>
            ) : (
              <FieldDescription>
                {recipients
                  ? `${emails.length} unique · ${duplicates} duplicate${duplicates === 1 ? "" : "s"} removed`
                  : `Up to ${MAX_RECIPIENTS} addresses, separated by commas or new lines.`}
              </FieldDescription>
            )}
          </div>
        </Field>
        <div className="flex flex-col gap-2">
          <p className="font-mono text-label tracking-label text-muted-foreground uppercase">
            Email preview
          </p>
          <div className="flex flex-col gap-3 rounded-md border bg-panel p-4 text-sm wrap-anywhere">
            <p className="font-medium">{preview.subject}</p>
            <p className="whitespace-pre-line">{preview.text}</p>
          </div>
        </div>
        <Field orientation="horizontal">
          <FieldLabel htmlFor="campaign-later">Schedule for later</FieldLabel>
          <Switch
            id="campaign-later"
            checked={later}
            disabled={saving}
            onCheckedChange={setLater}
          />
        </Field>
        {later && (
          <Field density="compact">
            <FieldLabel htmlFor="campaign-time">
              Send time ({new Intl.DateTimeFormat().resolvedOptions().timeZone})
            </FieldLabel>
            <Input
              type="datetime-local"
              id="campaign-time"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              disabled={saving}
            />
          </Field>
        )}
        <Field orientation="horizontal">
          <Checkbox
            id="campaign-consent"
            checked={permission}
            disabled={saving || Boolean(error)}
            onCheckedChange={(checked) => setPermission(checked === true)}
          />
          <FieldLabel htmlFor="campaign-consent">
            I have permission to email everyone on this list.
          </FieldLabel>
        </Field>
      </FieldGroup>
      <DialogFooter>
        <Button
          disabled={saving || !permission || Boolean(error) || (later && !date)}
          onClick={submit}
        >
          {saving ? "Queuing…" : later ? "Schedule campaign" : "Send now"}
        </Button>
      </DialogFooter>
    </>
  )
}
