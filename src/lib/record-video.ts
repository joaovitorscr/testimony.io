import { VIDEO_BYTES, VIDEO_SECONDS, VIDEO_TYPES } from "@convex/lib/video"

/** Abort releases the devices even if permission arrives after the form closes. */
export async function recordVideo(
  signal: AbortSignal,
  onStart: (recorder: MediaRecorder) => void,
  onTick: (seconds: number) => void,
  onFinish: (file: Blob) => void,
  onError: (message: string) => void
) {
  const mimeType =
    typeof MediaRecorder !== "undefined" &&
    VIDEO_TYPES.find((type) => MediaRecorder.isTypeSupported(type))
  if (!navigator.mediaDevices?.getUserMedia || !mimeType) {
    return onError("Recording isn’t available here. Upload a video instead.")
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: {
        width: { ideal: 640 },
        height: { ideal: 360 },
        facingMode: "user",
      },
    })
    const release = () => {
      for (const track of stream.getTracks()) track.stop()
    }
    if (signal.aborted) return release()
    signal.addEventListener("abort", release, { once: true })

    const recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: 800000,
      audioBitsPerSecond: 64000,
    })
    const chunks: Blob[] = []
    let size = 0
    const stop = () => {
      if (recorder.state === "recording") recorder.stop()
    }
    recorder.addEventListener(
      "dataavailable",
      ({ data }) => {
        size += data.size
        chunks.push(data)
        if (size > VIDEO_BYTES) stop()
      },
      { signal }
    )
    recorder.addEventListener(
      "error",
      () => onError("Recording failed. Try again or upload a video."),
      { signal }
    )
    recorder.addEventListener(
      "stop",
      () => onFinish(new Blob(chunks, { type: mimeType })),
      { signal }
    )

    recorder.start(1000)
    onStart(recorder)
    const start = Date.now()
    const timer = setInterval(
      () => onTick(Math.floor((Date.now() - start) / 1000)),
      1000
    )
    const timeout = setTimeout(stop, VIDEO_SECONDS * 1000)
    signal.addEventListener(
      "abort",
      () => {
        clearInterval(timer)
        clearTimeout(timeout)
        stop()
      },
      { once: true }
    )
  } catch {
    if (!signal.aborted)
      onError(
        "Can’t access the camera and microphone. Allow access or upload a video instead."
      )
  }
}
