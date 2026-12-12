"use client"

import { api } from "@convex/_generated/api"
import { useMutation } from "convex/react"
import { useState, useTransition } from "react"

import { Button } from "@/components/ui/button"

export function Unsubscribe() {
  const unsubscribe = useMutation(api.campaigns.unsubscribe)
  const [saving, startSaving] = useTransition()
  const [result, setResult] = useState<"saved" | "invalid" | "error">()

  function confirm() {
    const token = window.location.hash.slice(1)
    startSaving(async () => {
      try {
        setResult((await unsubscribe({ token })) ? "saved" : "invalid")
      } catch {
        setResult("error")
      }
    })
  }

  if (result === "saved")
    return (
      <output>
        You’ve unsubscribed from this project’s testimonial requests.
      </output>
    )
  if (result === "invalid")
    return (
      <output>This link is invalid. Open the full link in your email.</output>
    )
  return (
    <>
      <p>Stop receiving testimonial requests from this project?</p>
      <Button disabled={saving} onClick={confirm}>
        {saving ? "Saving…" : "Unsubscribe"}
      </Button>
      {result === "error" && (
        <p role="alert">We couldn’t save your preference. Please try again.</p>
      )}
    </>
  )
}
