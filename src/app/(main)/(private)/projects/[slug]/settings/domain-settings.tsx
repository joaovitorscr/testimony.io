import { api } from "@convex/_generated/api"
import type { Id } from "@convex/_generated/dataModel"
import { useAction, useMutation, useQuery } from "convex/react"
import { ConvexError } from "convex/values"
import { CopyIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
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

const statuses = {
  ownership: "Awaiting proof",
  dns: "DNS pending",
  active: "Verified",
  removing: "Disconnected",
  error: "Check failed",
}

export function DomainSettings({ projectId }: { projectId: Id<"projects"> }) {
  const settings = useQuery(api.domains.settings, { projectId })
  const add = useMutation(api.domains.add)
  const update = useAction(api.domainProvider.update)
  const [hostname, setHostname] = useState("")
  const [pending, setPending] = useState<"add" | "check" | "remove">()
  const [confirm, setConfirm] = useState(false)
  const { copy } = useCopy()

  if (!settings?.enabled) return null
  const { domain } = settings
  const active = domain?.status === "active"
  const removing = domain?.status === "removing"
  const origin = "https://" + domain?.hostname

  async function run(operation: "add" | "check" | "remove") {
    if (pending) return
    setPending(operation)
    try {
      if (operation === "add") {
        await add({ projectId, hostname })
        setHostname("")
      } else {
        const status = await update({
          projectId,
          remove: operation === "remove",
        })
        if (!status) toast.success("Domain removed")
        else if (status === "active") toast.success("Domain verified")
        else
          toast(
            status === "ownership"
              ? "We couldn’t find the matching TXT record yet."
              : "Waiting for DNS to update."
          )
      }
    } catch (error) {
      toast.error(
        error instanceof ConvexError
          ? String(error.data)
          : "Couldn’t update the domain."
      )
    } finally {
      setConfirm(false)
      setPending(undefined)
    }
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        if (!confirm && !removing) void run(domain ? "check" : "add")
      }}
    >
      <Card variant="flush">
        <CardContent variant="compact">
          <FieldGroup density="compact">
            <Field>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <FieldLabel htmlFor="custom-domain" size="lead">
                  Custom domain
                </FieldLabel>
                {domain && (
                  <output>
                    <Badge variant={active ? "mint" : "secondary"}>
                      {statuses[domain.status]}
                    </Badge>
                  </output>
                )}
              </div>
              {!domain && (
                <FieldDescription>
                  Use your own domain for the collection form and Wall of Love.
                  Your existing links will keep working.
                </FieldDescription>
              )}
              <Input
                id="custom-domain"
                placeholder="reviews.example.com"
                spellCheck={false}
                autoComplete="off"
                autoCapitalize="none"
                maxLength={242}
                readOnly={!!domain}
                value={domain?.hostname ?? hostname}
                disabled={pending === "add"}
                onChange={(e) => setHostname(e.target.value)}
              />
            </Field>
            {domain &&
              !removing &&
              (active ? (
                [
                  ["Collection form", origin + "/"],
                  ["Wall of Love", origin + "/wall"],
                ].map(([label, url]) => (
                  <div
                    key={url}
                    className="flex items-center justify-between gap-3"
                  >
                    <div className="flex min-w-0 flex-col gap-1 text-sm">
                      {label}
                      <a
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className="break-all text-primary hover:underline"
                      >
                        {url}
                      </a>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void copy(url, label + " link copied")}
                    >
                      Copy link
                    </Button>
                  </div>
                ))
              ) : (
                <>
                  <FieldDescription>
                    {domain.status === "ownership"
                      ? "Add this TXT record at your DNS provider, then check verification to get the routing records."
                      : domain.status === "dns"
                        ? "Keep the TXT record and add the remaining records. Check again after DNS updates."
                        : "Check the DNS records and hosting configuration, then try again."}
                  </FieldDescription>
                  {domain.records.map((record) => (
                    <div
                      key={record.type + record.name}
                      className="flex items-center justify-between gap-3"
                    >
                      <div className="flex min-w-0 flex-col gap-1 font-mono text-xs break-all">
                        <span>
                          {record.type} · {record.name}
                        </span>
                        <span className="text-muted-foreground">
                          {record.value}
                        </span>
                      </div>
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        aria-label={
                          "Copy " + record.type + " value for " + record.name
                        }
                        onClick={() =>
                          void copy(record.value, "Record value copied")
                        }
                      >
                        <CopyIcon />
                      </Button>
                    </div>
                  ))}
                </>
              ))}
            {removing && (
              <FieldDescription>
                Routing has stopped. Retry removal to disconnect this hostname
                from Vercel.
              </FieldDescription>
            )}
            {confirm && !removing && (
              <FieldDescription>
                Remove this domain? Both custom links will stop working. Your
                original links will stay available.
              </FieldDescription>
            )}
          </FieldGroup>
        </CardContent>
        <CardFooter variant="muted">
          <div className="flex w-full flex-wrap justify-end gap-2">
            {domain && !removing && (
              <Button
                type="button"
                size="sm"
                className="mr-auto"
                variant="ghost"
                disabled={!!pending}
                onClick={() => setConfirm(!confirm)}
              >
                {confirm ? "Cancel" : "Remove domain"}
              </Button>
            )}
            {confirm || removing ? (
              <Button
                type="button"
                size="sm"
                variant="destructive"
                disabled={!!pending}
                onClick={() => void run("remove")}
              >
                {pending === "remove"
                  ? "Removing…"
                  : removing
                    ? "Retry removal"
                    : "Confirm removal"}
              </Button>
            ) : (
              <Button
                type="submit"
                size="sm"
                disabled={!!pending || (!domain && !hostname.trim())}
              >
                {domain
                  ? pending
                    ? "Checking…"
                    : "Check verification"
                  : pending
                    ? "Adding…"
                    : "Add domain"}
              </Button>
            )}
          </div>
        </CardFooter>
      </Card>
    </form>
  )
}
