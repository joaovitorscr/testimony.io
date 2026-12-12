"use client"

import { useEffect } from "react"

const counted = new WeakSet<Element>()

/** Observe the rendered widget inside the iframe, including the host page's viewport. */
export function observeView(widgetId: string) {
  if (window.parent === window || typeof IntersectionObserver === "undefined") {
    return
  }
  const widget = document.querySelector(".tm-root")
  if (!widget || counted.has(widget)) {
    return
  }

  let stopped = false
  const observer = new IntersectionObserver(
    (entries) => {
      if (
        stopped ||
        document.visibilityState !== "visible" ||
        !entries.some(
          ({ isIntersecting, intersectionRect }) =>
            isIntersecting &&
            intersectionRect.width > 0 &&
            intersectionRect.height > 0
        )
      ) {
        return
      }
      stop()
      if (counted.has(widget)) {
        return
      }
      counted.add(widget)
      void fetch(`/embed/${encodeURIComponent(widgetId)}/view`, {
        method: "POST",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        keepalive: true,
      }).catch(() => {})
    },
    { threshold: Number.EPSILON }
  )

  const observeVisibleTab = () => {
    observer.disconnect()
    if (document.visibilityState === "visible") {
      observer.observe(widget)
    }
  }

  function stop() {
    stopped = true
    observer.disconnect()
    document.removeEventListener("visibilitychange", observeVisibleTab)
  }

  document.addEventListener("visibilitychange", observeVisibleTab)
  observeVisibleTab()
  return stop
}

export function EmbedView({ widgetId }: { widgetId: string }) {
  useEffect(() => observeView(widgetId), [widgetId])
  return null
}
