"use client"

import { CheckIcon, CopyIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { useCopy } from "@/hooks/use-copy"

/** A recessed code block with a filename bar and a copy button. */
export function CodeBlock({
  code,
  label,
  filename,
}: {
  code: string
  label: string
  filename: string
}) {
  const { copied, copy } = useCopy()

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-muted/60">
      <div className="flex items-center justify-between gap-3 border-b border-border px-3 py-1.5">
        <span className="font-mono text-label text-muted-foreground">
          {filename}
        </span>
        <Button
          type="button"
          variant={copied ? "mint" : "ghost"}
          size="xs"
          className="min-w-22"
          aria-label={copied ? `${label} copied` : `Copy ${label}`}
          onClick={() => {
            void copy(
              code,
              `${label.charAt(0).toUpperCase()}${label.slice(1)} copied`
            )
          }}
        >
          {copied ? <CheckIcon /> : <CopyIcon />}
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-code leading-relaxed text-foreground">
        <code>{code}</code>
      </pre>
    </div>
  )
}
