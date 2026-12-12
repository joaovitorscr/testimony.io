"use client"

import { api } from "@convex/_generated/api"
import { useMutation, useQuery } from "convex/react"
import type { FunctionArgs } from "convex/server"
import { format } from "date-fns"
import { useState, useSyncExternalStore } from "react"
import { toast } from "sonner"

import { RatingStars } from "@/components/rating-stars"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"

type Decision = FunctionArgs<typeof api.permissionRequests.respond>["decision"]

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange)
  return () => window.removeEventListener("hashchange", onChange)
}

export function PermissionRequest() {
  const token = useSyncExternalStore(
    subscribe,
    () => window.location.hash.slice(1),
    () => null
  )
  return token === null ? null : <Review key={token} token={token} />
}

const messages = {
  accepted: [
    "Permission granted",
    "Thank you. The team will review your testimonial before publishing it.",
  ],
  declined: [
    "Permission declined",
    "The team will see that you declined. You can close this page.",
  ],
  unavailable: [
    "This link is no longer available",
    "It may have expired, been canceled or already received a response. Contact the sender if you need a new link.",
  ],
}

function Review({ token }: { token: string }) {
  const request = useQuery(api.permissionRequests.get, { token })
  const respond = useMutation(api.permissionRequests.respond)
  const [result, setResult] = useState<keyof typeof messages>()
  const [saving, setSaving] = useState<Decision>()

  async function decide(decision: Decision) {
    setSaving(decision)
    try {
      const recorded = await respond({ token, decision })
      setResult(recorded ? decision : "unavailable")
    } catch {
      toast.error("Couldn't save your response. Please try again.")
    } finally {
      setSaving(undefined)
    }
  }

  if (result || (request === null && !saving)) {
    const [title, body] = messages[result ?? "unavailable"]
    return (
      <output className="flex flex-col gap-3">
        <h1 className="font-display text-title leading-title tracking-headline">
          {title}
        </h1>
        <p className="text-muted-foreground">{body}</p>
      </output>
    )
  }
  if (!request)
    return <Skeleton className="h-64" aria-label="Loading request" />
  const { quote, projectName, terms, expiresAt } = request
  const detail = [quote.customerTitle, quote.customerCompany]
    .filter(Boolean)
    .join(", ")

  return (
    <>
      <header className="flex flex-col gap-2">
        <p
          dir="auto"
          className="font-mono text-label tracking-widest text-muted-foreground"
        >
          {projectName}
        </p>
        <h1 className="font-display text-title leading-title tracking-headline sm:text-headline-lg">
          May we share your feedback?
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Check the wording and your details before you decide.
        </p>
      </header>
      <figure className="flex flex-col gap-4 rounded-md border bg-card p-6">
        {quote.rating && <RatingStars value={quote.rating} />}
        <blockquote
          dir="auto"
          className="font-serif text-xl leading-snug whitespace-pre-wrap"
        >
          {quote.text}
        </blockquote>
        <figcaption className="text-sm whitespace-pre-wrap">
          <p dir="auto" className="font-medium">
            {quote.customerName}
          </p>
          {detail && (
            <p dir="auto" className="text-muted-foreground">
              {detail}
            </p>
          )}
        </figcaption>
      </figure>
      <div className="flex flex-col gap-4">
        <p className="leading-relaxed">{terms}</p>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            disabled={!!saving}
            onClick={() => {
              void decide("accepted")
            }}
          >
            {saving === "accepted" ? "Saving…" : "Give permission"}
          </Button>
          <Button
            variant="outline"
            disabled={!!saving}
            onClick={() => {
              void decide("declined")
            }}
          >
            {saving === "declined" ? "Saving…" : "Decline"}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          You can respond once. This link expires{" "}
          {format(expiresAt, "MMM d, yyyy 'at' p")}.
        </p>
      </div>
    </>
  )
}
