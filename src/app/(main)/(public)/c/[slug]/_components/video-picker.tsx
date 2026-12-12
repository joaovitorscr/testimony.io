"use client"

import { VIDEO_LIMITS, VIDEO_TYPES, videoTypeError } from "@convex/lib/video"
import { UploadIcon, VideoIcon, SquareIcon } from "lucide-react"
import { useEffect, useRef, useState } from "react"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"
import { VideoPreview } from "@/components/video-preview"
import { recordVideo } from "@/lib/record-video"

export type VideoChoice = null | "busy" | { file: Blob; permission: boolean }

function LivePreview({ stream }: { stream: MediaStream }) {
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    const video = ref.current
    if (!video) return
    video.srcObject = stream
    void video.play().catch(() => undefined)
    return () => {
      video.srcObject = null
    }
  }, [stream])
  return (
    <video
      aria-label="Live camera preview"
      ref={ref}
      playsInline
      muted
      className="aspect-video w-full rounded-md bg-foreground"
    />
  )
}

export function VideoPicker({
  value,
  onChange,
  projectName,
  disabled,
}: {
  value: VideoChoice
  onChange: (choice: VideoChoice) => void
  projectName: string
  disabled: boolean
}) {
  const input = useRef<HTMLInputElement>(null)
  const capture = useRef<AbortController | null>(null)
  const [error, setError] = useState("")
  const [recorder, setRecorder] = useState<MediaRecorder | null>(null)
  const [seconds, setSeconds] = useState(0)

  useEffect(() => () => capture.current?.abort(), [])

  function reset(message = "") {
    capture.current?.abort()
    setError(message)
    setRecorder(null)
    onChange(null)
  }

  function choose(file: Blob) {
    const message = videoTypeError(file.type, file.size)
    if (message) return reset(message)
    setError("")
    onChange({ file, permission: false })
  }

  function record() {
    reset()
    const controller = new AbortController()
    capture.current = controller
    setSeconds(0)
    onChange("busy")
    void recordVideo(
      controller.signal,
      setRecorder,
      setSeconds,
      (file) => {
        controller.abort()
        setRecorder(null)
        choose(file)
      },
      reset
    )
  }
  const selected = value && value !== "busy" ? value : null
  return (
    <Field data-invalid={!!error}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <FieldLabel htmlFor="video">
            Video{" "}
            <span className="font-normal text-muted-foreground">
              (optional)
            </span>
          </FieldLabel>
          <FieldDescription>{VIDEO_LIMITS}</FieldDescription>
        </div>
        {value === "busy" ? (
          recorder ? (
            <Button
              type="button"
              onClick={() => {
                if (recorder.state === "recording") recorder.stop()
              }}
            >
              <SquareIcon data-icon="inline-start" />
              Stop recording <span className="tabular-nums">{seconds}s</span>
            </Button>
          ) : (
            <div className="flex items-center gap-2">
              <output className="text-sm">Waiting for camera…</output>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => reset()}
              >
                Cancel
              </Button>
            </div>
          )
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={disabled}
              size="sm"
              onClick={record}
            >
              <VideoIcon data-icon="inline-start" />
              {selected ? "Retake" : "Start recording"}
            </Button>
            {selected ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={disabled}
                onClick={() => reset()}
              >
                Remove
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={disabled}
                onClick={() => input.current?.click()}
              >
                <UploadIcon data-icon="inline-start" />
                Upload video
              </Button>
            )}
          </div>
        )}
      </div>
      <input
        type="file"
        hidden
        ref={input}
        id="video"
        accept={VIDEO_TYPES.join(",")}
        disabled={disabled || value === "busy"}
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ""
          if (file) choose(file)
        }}
      />
      {recorder && <LivePreview stream={recorder.stream} />}
      {selected && (
        <>
          <VideoPreview
            file={selected.file}
            label="Preview your video"
            onInvalid={reset}
          />
          <FieldDescription>
            Include the main points in your written testimonial so people can
            read it without sound.
          </FieldDescription>
          <Field orientation="horizontal">
            <Checkbox
              id="permission"
              checked={selected.permission}
              disabled={disabled}
              onCheckedChange={(permission) =>
                onChange({ ...selected, permission: permission === true })
              }
            />
            <FieldLabel htmlFor="permission">
              I give {projectName} permission to publish my video and audio with
              this testimonial on their website.
            </FieldLabel>
          </Field>
        </>
      )}
      {error && <FieldError>{error}</FieldError>}
    </Field>
  )
}
