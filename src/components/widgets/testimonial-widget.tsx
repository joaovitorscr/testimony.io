import { StarIcon } from "lucide-react"
import type { CSSProperties } from "react"

import { Badge } from "@/components/ui/badge"
import { computeRating } from "@/lib/rating"

import "./testimonial-widget.css"
import type { WidgetProps } from "./types"
import { WidgetCards } from "./widget-cards"

const HEX = /^#[\da-f]{6}$/iu

function RatingBadge({ testimonials, settings }: WidgetProps) {
  const rating = settings.showRating ? computeRating(testimonials) : null
  const count = rating?.count ?? testimonials.length
  const label = rating ? "rating" : "testimonial"

  return (
    <Badge variant="outline">
      {rating && (
        <span>
          <StarIcon aria-hidden="true" size={16} fill="currentColor" />
          {rating.average.toFixed(1)} / 5
        </span>
      )}
      <span>{`${count} ${label}${count === 1 ? "" : "s"}`}</span>
    </Badge>
  )
}

export function TestimonialWidget({ testimonials, settings }: WidgetProps) {
  if (testimonials.length === 0) {
    return null
  }
  const accent = HEX.test(settings.accentColor)
    ? settings.accentColor
    : "#626778"
  return (
    <div
      className="tm-root"
      style={{ "--tm-accent": accent } as CSSProperties}
      data-theme={settings.theme}
      data-layout={settings.layout}
    >
      {settings.layout === "badge" ? (
        <RatingBadge testimonials={testimonials} settings={settings} />
      ) : (
        <WidgetCards
          testimonials={
            settings.layout === "single"
              ? testimonials.slice(0, 1)
              : testimonials
          }
          settings={settings}
        />
      )}
    </div>
  )
}
