"use client"

import { VIDEO_SECONDS } from "@convex/lib/video"
import { useEffect, useRef } from "react"

export function VideoPreview({
  file,
  label,
  onInvalid,
}: {
  file: Blob
  label: string
  onInvalid?: (message: string) => void
}) {
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    const video = ref.current
    if (!video) return
    const url = URL.createObjectURL(file)
    video.src = url
    return () => URL.revokeObjectURL(url)
  }, [file])
  return (
    // oxlint-disable-next-line jsx-a11y/media-has-caption -- Customer recordings have no timed captions. The written testimonial accompanies the video.
    <video
      ref={ref}
      aria-label={label}
      controls
      playsInline
      className="aspect-video w-full max-w-lg rounded-md bg-foreground"
      onLoadedMetadata={({ currentTarget }) => {
        if (
          !currentTarget.videoWidth ||
          (file instanceof File &&
            (!Number.isFinite(currentTarget.duration) ||
              currentTarget.duration > VIDEO_SECONDS))
        )
          onInvalid?.("Choose a playable video up to 45 seconds long.")
      }}
      onError={() =>
        onInvalid?.(
          "This video can’t be played. Choose another MP4 or WebM file."
        )
      }
    />
  )
}
