import { afterEach, expect, test, vi } from "vitest"

import { observeView } from "@/app/(embed)/embed/[widgetId]/embed-view"

afterEach(() => vi.unstubAllGlobals())

function iframe() {
  const post = vi.fn().mockResolvedValue(undefined)
  const observe = vi.fn()
  const root = {}
  const page = Object.assign(new EventTarget(), {
    visibilityState: "visible",
    querySelector: vi.fn().mockReturnValue(root),
  })
  const callbacks: ((height: number) => void)[] = []
  class Observer {
    observe = observe
    disconnect = vi.fn()
    constructor(
      callback: (
        entries: {
          isIntersecting: boolean
          intersectionRect: { width: number; height: number }
        }[]
      ) => void
    ) {
      callbacks.push((height) =>
        callback([
          {
            isIntersecting: height >= 0,
            intersectionRect: { width: 100, height },
          },
        ])
      )
    }
  }
  vi.stubGlobal("window", { parent: {} })
  vi.stubGlobal("document", page)
  vi.stubGlobal("IntersectionObserver", Observer)
  vi.stubGlobal("fetch", post)
  return {
    page,
    observe,
    post,
    intersect: (height: number) =>
      callbacks.forEach((notify) => notify(height)),
  }
}

test("waits for a visible tab and a visible widget, then sends one anonymous POST", () => {
  const { page, observe, post, intersect } = iframe()
  page.visibilityState = "hidden"
  observeView("abc")
  expect(observe).not.toHaveBeenCalled()
  page.visibilityState = "visible"
  page.dispatchEvent(new Event("visibilitychange"))
  expect(observe).toHaveBeenCalledOnce()
  intersect(-1)
  intersect(0)
  expect(post).not.toHaveBeenCalled()
  intersect(10)
  intersect(0)
  intersect(1)
  observeView("abc")
  expect(observe).toHaveBeenCalledOnce()
  expect(post).toHaveBeenCalledExactlyOnceWith("/embed/abc/view", {
    method: "POST",
    credentials: "omit",
    referrerPolicy: "no-referrer",
    keepalive: true,
  })
})

test("skips empty and top-level pages and ignores callbacks after cleanup", () => {
  const { page, observe, post, intersect } = iframe()
  page.querySelector.mockReturnValueOnce(null)
  observeView("empty")
  const stop = observeView("widget")
  stop?.()
  intersect(1)
  vi.stubGlobal("window", globalThis)
  vi.stubGlobal("parent", globalThis)
  observeView("standalone")
  expect(observe).toHaveBeenCalledOnce()
  expect(post).not.toHaveBeenCalled()
})

test("overlapping observers for the same render cannot double count", () => {
  const { post, intersect } = iframe()
  observeView("abc")
  observeView("abc")
  intersect(20)
  expect(post).toHaveBeenCalledOnce()
})
