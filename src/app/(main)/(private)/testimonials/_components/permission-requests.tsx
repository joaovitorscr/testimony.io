"use client"

import { api } from "@convex/_generated/api"
import { useMutation, usePaginatedQuery } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { ConvexError } from "convex/values"
import { format } from "date-fns"
import { CheckIcon, CopyIcon, LinkIcon, PlusIcon } from "lucide-react"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"

import { useProject } from "@/components/project-context"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { FieldGroup } from "@/components/ui/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"
import { Skeleton } from "@/components/ui/skeleton"
import { env } from "@/env"
import { useCopy } from "@/hooks/use-copy"

import { type Feedback, FeedbackFields } from "./add-testimonial-dialog"

type Request = FunctionReturnType<
  typeof api.permissionRequests.list
>["page"][number]

function RequestRow({ request }: { request: Request }) {
  const cancel = useMutation(api.permissionRequests.cancel)
  const [canceling, setCanceling] = useState(false)
  const { copy, copied } = useCopy()
  const { quote, token, status, expiresAt, respondedAt } = request
  const link = new URL(`/permission#${token}`, env.NEXT_PUBLIC_APP_URL).href

  async function revoke() {
    setCanceling(true)
    try {
      const canceled = await cancel({ id: request._id })
      toast(canceled ? "Request canceled" : "This request has already closed.")
    } catch {
      toast.error("Couldn't cancel this request. Please try again.")
    } finally {
      setCanceling(false)
    }
  }

  return (
    <li className="flex min-w-0 flex-col gap-2 py-4">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium [overflow-wrap:anywhere]" dir="auto">
          {quote.customerName}
        </p>
        <Badge variant={status === "accepted" ? "mint" : "secondary"}>
          {status[0].toUpperCase() + status.slice(1)}
        </Badge>
      </div>
      <p
        dir="auto"
        className="line-clamp-2 text-sm [overflow-wrap:anywhere] text-muted-foreground"
      >
        {quote.text}
      </p>
      {respondedAt && (
        <p className="text-xs text-muted-foreground">
          {format(respondedAt, "MMM d, yyyy · p")}
        </p>
      )}
      {token && (
        <>
          <InputGroup tone="muted">
            <InputGroupInput
              mono
              compact
              readOnly
              aria-label={`Permission link for ${quote.customerName}`}
              value={link}
              onFocus={(event) => event.target.select()}
            />
            <InputGroupAddon align="inline-end">
              <InputGroupButton
                onClick={() => {
                  void copy(link, "Permission link copied")
                }}
              >
                {copied ? (
                  <CheckIcon data-icon="inline-start" />
                ) : (
                  <CopyIcon data-icon="inline-start" />
                )}
                {copied ? "Copied" : "Copy link"}
              </InputGroupButton>
            </InputGroupAddon>
          </InputGroup>
          <div className="flex flex-wrap items-center justify-between gap-1">
            <p className="text-xs text-muted-foreground">
              Expires {format(expiresAt, "MMM d · p")}
            </p>
            <Button
              size="sm"
              variant="ghost-muted"
              disabled={canceling}
              onClick={revoke}
            >
              Cancel request
            </Button>
          </div>
        </>
      )}
    </li>
  )
}

function Requests() {
  const { project } = useProject()
  const projectId = project._id
  const { results, status, loadMore } = usePaginatedQuery(
    api.permissionRequests.list,
    { projectId },
    { initialNumItems: 10 }
  )
  const [creating, setCreating] = useState(false)
  const create = useMutation(api.permissionRequests.create)
  const form = useForm<Feedback>()
  const { isSubmitting } = form.formState
  const showForm = creating || (status === "Exhausted" && results.length === 0)

  async function submit(values: Feedback) {
    try {
      await create({ ...values, projectId })
      form.reset()
      setCreating(false)
      toast.success("Permission link ready to share")
    } catch (error) {
      toast.error(
        error instanceof ConvexError
          ? String(error.data)
          : "Couldn't create a link. Please try again."
      )
    }
  }

  return (
    <>
      <DialogHeader flush>
        <DialogTitle>
          {showForm ? "Request permission" : "Permission requests"}
        </DialogTitle>
        <DialogDescription>
          {showForm
            ? "Send your customer a private link that expires in seven days. If they agree to website use, the quote goes to Pending."
            : "Share each link only with the named customer. Anyone with the link can respond once."}
        </DialogDescription>
      </DialogHeader>
      {status === "LoadingFirstPage" ? (
        <Skeleton className="mx-6 mb-6 h-24" />
      ) : showForm ? (
        <form autoComplete="off" onSubmit={form.handleSubmit(submit)}>
          <div className="px-6 pb-5">
            <FieldGroup density="compact">
              <FeedbackFields register={form.register} />
            </FieldGroup>
          </div>
          <DialogFooter variant="muted">
            {results.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                disabled={isSubmitting}
                onClick={() => setCreating(false)}
              >
                Back
              </Button>
            )}
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Creating…" : "Create link"}
            </Button>
          </DialogFooter>
        </form>
      ) : (
        <div className="min-w-0 px-6">
          <Button size="sm" onClick={() => setCreating(true)}>
            <PlusIcon data-icon="inline-start" />
            New request
          </Button>
          <ul className="mt-4 divide-y border-t">
            {results.map((request) => (
              <RequestRow key={request._id} request={request} />
            ))}
          </ul>
          {status === "CanLoadMore" && (
            <Button
              className="mb-4"
              variant="outline"
              size="sm"
              onClick={() => loadMore(10)}
            >
              Load more
            </Button>
          )}
        </div>
      )}
    </>
  )
}

export function PermissionRequests() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">
          <LinkIcon data-icon="inline-start" />
          Permission requests
        </Button>
      </DialogTrigger>
      <DialogContent flush>
        <Requests />
      </DialogContent>
    </Dialog>
  )
}
