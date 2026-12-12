import { api } from "@convex/_generated/api"

import { EmbedResize } from "@/components/embed-resize"
import { TestimonialWidget } from "@/components/widgets/testimonial-widget"
import { publicWidgetClient } from "@/lib/public-widget"

import { EmbedView } from "./embed-view"

export const revalidate = 60

export function generateStaticParams() {
  return []
}

const convex = publicWidgetClient(revalidate)

export default async function EmbedPage({
  params,
}: {
  params: Promise<{ widgetId: string }>
}) {
  const { widgetId } = await params
  const result = await convex.query(api.widgets.getPublic, { widgetId })

  return (
    <>
      {result.status === "ok" ? (
        <>
          <TestimonialWidget
            testimonials={result.testimonials}
            settings={result.settings}
          />
          <EmbedView widgetId={widgetId} />
        </>
      ) : (
        <p
          style={{
            margin: 0,
            padding: 16,
            fontFamily: "system-ui",
            fontSize: 14,
          }}
        >
          Widget not found. Check the embed code in Testimony.io → Display.
        </p>
      )}
      <EmbedResize />
    </>
  )
}
