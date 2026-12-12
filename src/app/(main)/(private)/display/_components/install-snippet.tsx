"use client"

import { CodeBlock } from "@/components/code-block"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { env } from "@/env"

/** The HTML to paste into a site: the widget iframe plus the script that sizes it. */
function embedSnippet(appUrl: string, widgetId: string) {
  return `<iframe src="${appUrl}/embed/${widgetId}" title="Testimonials" loading="lazy" style="width:100%;height:480px;border:0"></iframe>
<script src="${appUrl}/embed.js" async></script>`
}

/** A server-side fetch of the public API, for rendering with the site's own markup. */
function apiSnippet(url: string) {
  return `// On your server, e.g. in a Next.js Server Component
const res = await fetch("${url}", {
  next: { revalidate: 60 },
});
if (!res.ok) throw new Error(\`Testimonials: \${res.status}\`);
const { testimonials } = await res.json();
// [{ id, text, name, title, company, rating, avatarUrl, videoUrl, createdAt }]`
}

export function InstallSnippet({ widgetId }: { widgetId: string }) {
  const appUrl = env.NEXT_PUBLIC_APP_URL
  const apiUrl = `${appUrl}/api/v1/widgets/${widgetId}`

  return (
    <section className="rounded-lg border border-border bg-card shadow-2xs">
      <div className="flex flex-col gap-1 border-b border-border px-5 py-4">
        <h2 className="text-lead font-semibold tracking-snug text-foreground">
          Add it to your site
        </h2>
        <p className="text-compact text-muted-foreground">
          Embed the widget with one snippet, or fetch the quotes and render them
          yourself.
        </p>
      </div>

      <div className="p-5">
        <Tabs defaultValue="embed">
          <TabsList>
            <TabsTrigger value="embed">Embed</TabsTrigger>
            <TabsTrigger value="api">Public API</TabsTrigger>
          </TabsList>

          <TabsContent value="embed">
            <div className="flex flex-col gap-4">
              <p className="max-w-3xl text-compact leading-relaxed text-muted-foreground">
                Paste this where the testimonials should appear. It works on any
                site and resizes to fit its content. Changes reach your site on
                the next page load, within about a minute.
              </p>
              <CodeBlock
                code={embedSnippet(appUrl, widgetId)}
                label="embed code"
                filename="index.html"
              />
              <ul className="flex max-w-3xl list-disc flex-col gap-1 pl-5 text-compact text-muted-foreground">
                <li>
                  In React or another framework, render the iframe in your
                  component and load the script once. The script finds every
                  widget on the page, including ones added later.
                </li>
                <li>
                  If your site doesn&apos;t allow scripts, keep only the iframe.
                  It stays at the height in its style and scrolls.
                </li>
              </ul>
            </div>
          </TabsContent>

          <TabsContent value="api">
            <div className="flex flex-col gap-4">
              <p className="max-w-3xl text-compact leading-relaxed text-muted-foreground">
                Fetch your approved testimonials as JSON and use your own
                components. Fetching on your server puts the quotes in your
                page&apos;s HTML, where search engines see them. Up to 100, in
                the order set above. Changes show within a few minutes.
              </p>
              <CodeBlock code={apiUrl} label="API URL" filename="GET" />
              <CodeBlock
                code={apiSnippet(apiUrl)}
                label="API example"
                filename="page.tsx"
              />
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </section>
  )
}
