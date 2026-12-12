import { VIDEO_SECONDS } from "@convex/lib/video"
import { afterEach, expect, test, vi } from "vitest"

import { recordVideo } from "./record-video"

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

function camera() {
  const stop = vi.fn()
  const stream = { getTracks: () => [{ stop }] }
  const getUserMedia = vi.fn(async () => stream)
  vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } })
  class Recorder extends EventTarget {
    static isTypeSupported(type: string) {
      return type === "video/webm"
    }
    state = "inactive"
    start() {
      this.state = "recording"
    }
    stop() {
      this.state = "inactive"
      this.dispatchEvent(
        Object.assign(new Event("dataavailable"), { data: new Blob(["frame"]) })
      )
      this.dispatchEvent(new Event("stop"))
    }
  }
  vi.stubGlobal("MediaRecorder", Recorder)
  return { stop, getUserMedia }
}

test("stops on the time limit and hands the recorded bytes to preview", async () => {
  vi.useFakeTimers()
  const { stop } = camera()
  const controller = new AbortController()
  const finish = vi.fn((file: Blob) => {
    controller.abort()
    return file
  })
  const tick = vi.fn()
  await recordVideo(controller.signal, vi.fn(), tick, finish, vi.fn())
  expect(finish).not.toHaveBeenCalled()
  vi.advanceTimersByTime(VIDEO_SECONDS * 1000)
  expect(tick).toHaveBeenCalledWith(1)
  expect(finish).toHaveBeenCalledOnce()
  const [file] = finish.mock.calls[0]
  expect(file.type).toBe("video/webm")
  expect(await file.text()).toBe("frame")
  expect(stop).toHaveBeenCalledOnce()
  expect(vi.getTimerCount()).toBe(0)
})

test("canceling during the permission prompt releases late tracks without recording", async () => {
  const { stop } = camera()
  const controller = new AbortController()
  const start = vi.fn()
  const request = recordVideo(
    controller.signal,
    start,
    vi.fn(),
    vi.fn(),
    vi.fn()
  )
  controller.abort()
  await request
  expect(stop).toHaveBeenCalledOnce()
  expect(start).not.toHaveBeenCalled()
})

test("denied capture directs the sender to the file picker", async () => {
  const { getUserMedia } = camera()
  getUserMedia.mockRejectedValueOnce(new Error("Denied"))
  const error = vi.fn()
  await recordVideo(
    new AbortController().signal,
    vi.fn(),
    vi.fn(),
    vi.fn(),
    error
  )
  expect(error).toHaveBeenCalledWith(expect.stringContaining("upload a video"))
})
