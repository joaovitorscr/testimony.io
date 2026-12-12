import { readFileSync } from "node:fs"
import { runInNewContext } from "node:vm"

import { expect, test, vi } from "vitest"

import { collectionEmbedSnippet, collectionUrl } from "./collection-url"

const origin = "https://testimony.example"

test("embeds the same collection link with a scrollable fallback", () => {
  const snippet = collectionEmbedSnippet(`${origin}/`, "paper-trail")
  expect(snippet).toContain(
    `src="${collectionUrl(origin, "paper-trail")}?embed=1"`
  )
  expect(snippet).toContain("width:100%;height:1000px")
  expect(snippet).not.toContain("scrolling=")
  expect(snippet).toContain(`<script src="${origin}/embed.js" async></script>`)
})

test("encodes the slug as one segment and escapes both HTML attributes", () => {
  const snippet = collectionEmbedSnippet('https://a&b"c.example', 'a/b?x="&<>')
  expect(snippet).toContain(
    'src="https://a&amp;b&quot;c.example/c/a%2Fb%3Fx%3D%22%26%3C%3E?embed=1"'
  )
  expect(snippet).toContain('src="https://a&amp;b&quot;c.example/embed.js"')
})

function frame(src: string) {
  return {
    src,
    contentWindow: { postMessage: vi.fn() },
    style: { height: "1000px" },
  }
}

test("only the sending form or widget can resize its own frame", () => {
  const form = frame(`${origin}/c/acme?embed=1`)
  const widget = frame(`${origin}/embed/abc`)
  const standalone = frame(`${origin}/c/acme`)
  const foreign = frame("https://other.example/c/acme?embed=1")
  const frames = [form, widget, standalone, foreign]
  class Script {
    src = `${origin}/embed.js`
  }
  const addEventListener =
    vi.fn<(type: string, callback: (event: object) => void) => void>()
  runInNewContext(
    readFileSync(new URL("../../public/embed.js", import.meta.url), "utf8"),
    {
      URL,
      HTMLScriptElement: Script,
      document: { currentScript: new Script(), querySelectorAll: () => frames },
      location: { href: "https://host.example/" },
      addEventListener,
    }
  )
  const receive = addEventListener.mock.calls[0][1]
  const resize = (source: object, height: number, sender = origin) =>
    receive({
      origin: sender,
      source,
      data: { type: "testimony:height", height },
    })

  for (const target of [form, widget]) {
    expect(target.contentWindow.postMessage).toHaveBeenCalledWith(
      { type: "testimony:ping" },
      origin
    )
  }
  resize(form.contentWindow, 1200)
  expect(form.style.height).toBe("1200px")
  resize(form.contentWindow, 320)
  resize(widget.contentWindow, 260)
  resize(form.contentWindow, 800, "https://other.example")
  resize(form.contentWindow, Number.NaN)
  resize({}, 500)
  resize(standalone.contentWindow, 200)
  resize(foreign.contentWindow, 200)
  expect(frames.map((item) => item.style.height)).toEqual([
    "320px",
    "260px",
    "1000px",
    "1000px",
  ])
})

test("only video-enabled forms request camera and microphone access", () => {
  expect(collectionEmbedSnippet(origin, "acme")).not.toContain("allow=")
  expect(collectionEmbedSnippet(origin, "acme", true)).toContain(
    'allow="camera; microphone"'
  )
})
