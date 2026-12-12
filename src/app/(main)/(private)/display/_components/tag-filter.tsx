"use client"

import { api } from "@convex/_generated/api"
import type { Doc } from "@convex/_generated/dataModel"
import { useQuery, useMutation } from "convex/react"
import { ChevronDownIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { updateCachedWidget } from "@/lib/widget-cache"

export function TagFilter({ widget }: { widget: Doc<"widgets"> }) {
  const { projectId, tagFilter: value } = widget
  const setFilter = useMutation(api.widgets.setTagFilter).withOptimisticUpdate(
    (store, { widgetId, tagFilter }) => {
      updateCachedWidget(store, projectId, widgetId, {
        tagFilter: tagFilter ?? undefined,
      })
    }
  )
  async function select(tag: string) {
    try {
      await setFilter({ widgetId: widget._id, tagFilter: tag || null })
    } catch {
      toast.error("Couldn't save the tag filter")
    }
  }
  const [after, setAfter] = useState<string>()
  const page = useQuery(api.testimonials.listTags, { projectId, after })
  const empty = !value && !after && page?.tags.length === 0

  return (
    <Field>
      <FieldLabel htmlFor="widget-tag">Filter by tag</FieldLabel>
      <DropdownMenu
        onOpenChange={(open) => {
          if (!open) setAfter(undefined)
        }}
      >
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            id="widget-tag"
            variant="outline"
            className="max-w-full self-start"
            disabled={empty}
          >
            <span className="truncate">
              {value || "All approved testimonials"}
            </span>
            <ChevronDownIcon data-icon="inline-end" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuRadioGroup
            value={value ?? ""}
            onValueChange={(tag) => {
              void select(tag)
            }}
          >
            <DropdownMenuRadioItem value="">
              All approved testimonials
            </DropdownMenuRadioItem>
            {page?.tags.map((tag) => (
              <DropdownMenuRadioItem key={tag} value={tag}>
                <span className="break-all">{tag}</span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
          <DropdownMenuGroup>
            {after && (
              <DropdownMenuItem
                onSelect={(event) => {
                  event.preventDefault()
                  setAfter(undefined)
                }}
              >
                First tags
              </DropdownMenuItem>
            )}
            {page?.hasMore && (
              <DropdownMenuItem
                onSelect={(event) => {
                  event.preventDefault()
                  setAfter(page.tags.at(-1))
                }}
              >
                More tags
              </DropdownMenuItem>
            )}
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      {empty && (
        <FieldDescription>
          Add tags on the Testimonials page to filter this widget.
        </FieldDescription>
      )}
    </Field>
  )
}
