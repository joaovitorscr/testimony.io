"use client"

import { useAuthToken } from "@convex-dev/auth/react"
import { PlayIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { VideoPreview } from "@/components/video-preview"

export function ReviewVideo({ src, name }: { src: string; name: string }) {
  const token = useAuthToken()
  const [loading, setLoading] = useState(false)
  const [file, setFile] = useState<Blob | null>(null)
  async function load() {
    setLoading(true)
    try {
      const response = await fetch(src, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!response.ok) throw new Error()
      setFile(await response.blob())
    } catch {
      toast.error("Couldn’t load this video. Please try again.")
    } finally {
      setLoading(false)
    }
  }
  return file ? (
    <VideoPreview file={file} label={`Video testimonial from ${name}`} />
  ) : (
    <Button
      type="button"
      size="sm"
      className="self-start"
      variant="outline"
      disabled={!token || loading}
      onClick={load}
    >
      <PlayIcon data-icon="inline-start" />
      {loading ? "Loading video…" : "Review video"}
    </Button>
  )
}
